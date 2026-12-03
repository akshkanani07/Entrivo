import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/rbac";
import { requireOrg } from "@/lib/tenant";
import { z } from "zod";
import { requiredString, optionalString } from "@/lib/zod-helpers";
import { checkRateLimit } from "@/lib/rate-limit";
import { audit } from "@/services/audit/audit.service";

const createRoomSchema = z.object({
  action: optionalString(),
  name: requiredString("Room name is required"),
  officeId: optionalString(),
  capacity: z.preprocess(
    (v) => (v === null || v === undefined || v === "" ? undefined : Number(v)),
    z.number().int().positive().optional()
  ),
  floor: optionalString(),
  amenities: optionalString(),
  isAvailable: z.boolean().optional().nullable(),
});

const updateRoomSchema = z.object({
  id: requiredString("Room ID is required"),
  name: optionalString(),
  capacity: z.preprocess(
    (v) => (v === null || v === undefined || v === "" ? undefined : Number(v)),
    z.number().int().positive().optional()
  ),
  floor: optionalString(),
  amenities: optionalString(),
  isAvailable: z.boolean().optional().nullable(),
});

export async function GET() {
  try {
    const auth = await requirePermission("meetingRooms.read");
    if (auth.response) return auth.response;

    const org = requireOrg(auth.user);
    if (org.response) return org.response;
    const organizationId = org.organizationId;
    const limit = checkRateLimit(`meeting-room-create:${auth.user.id}`, { maxRequests: 30, windowMs: 60_000 });
    if (!limit.allowed) return NextResponse.json({ success: false, error: "Too many meeting-room updates." }, { status: 429 });

    const rooms = await prisma.meetingRoom.findMany({
      where: {
        office: { branch: { organizationId } },
        deletedAt: null,
      },
      include: {
        office: { include: { branch: true } },
        invitations: {
          where: { scheduledDate: { gte: new Date(new Date().setHours(0, 0, 0, 0)) } },
          include: { visitor: true, hostEmployee: { include: { user: true } } },
          take: 3,
          orderBy: { startTime: "asc" },
        },
      },
      orderBy: { name: "asc" },
    });

    const offices = await prisma.office.findMany({
      where: { branch: { organizationId } },
      orderBy: { name: "asc" },
    });

    return NextResponse.json({ success: true, data: rooms, offices });
  } catch (error) {
    console.error("Meeting rooms GET error:", error);
    return NextResponse.json({ success: false, error: "Failed to fetch meeting rooms" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requirePermission("meetingRooms.manage");
    if (auth.response) return auth.response;

    const org = requireOrg(auth.user);
    if (org.response) return org.response;
    const organizationId = org.organizationId;

    const body = await request.json();
    const parsed = createRoomSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    const { action, name, officeId, capacity, floor, amenities, isAvailable } = parsed.data;

    // 1-Click Seed Sample Meeting Rooms
    if (action === "seed_sample") {
      let branch = await prisma.branch.findFirst({ where: { organizationId } });
      if (!branch) {
        branch = await prisma.branch.create({
          data: { name: "Headquarters Campus", code: "HQ", organizationId, isMain: true },
        });
      }

      let office = await prisma.office.findFirst({ where: { branchId: branch.id } });
      if (!office) {
        office = await prisma.office.create({
          data: { name: "Main Tower - Floor 1", branchId: branch.id },
        });
      }

      const sampleRooms = [
        {
          name: "Executive Boardroom Alpha",
          capacity: 16,
          floor: "Floor 4 - Executive Wing",
          amenities: "4K Dual Displays, Zoom Rooms Bar, Ceiling Mic Array, Touch Controller, Espresso Bar",
          isAvailable: true,
        },
        {
          name: "Innovation Conference Suite B",
          capacity: 10,
          floor: "Floor 3 - Product Deck",
          amenities: "85-inch Interactive Whiteboard, Video Conference Bar, High-Speed WiFi 6",
          isAvailable: true,
        },
        {
          name: "Client Interview Lounge 1",
          capacity: 4,
          floor: "Floor 1 - Welcome Lobby",
          amenities: "Acoustic Glass, Presentation Display, Wireless Screen Mirroring",
          isAvailable: true,
        },
        {
          name: "Strategic Huddle Room C",
          capacity: 6,
          floor: "Floor 2 - Engineering Hub",
          amenities: "Whiteboard Wall, Polycom Conference Phone, Ultra-wide Video Cam",
          isAvailable: true,
        },
      ];

      for (const r of sampleRooms) {
        await prisma.meetingRoom.create({
          data: {
            ...r,
            officeId: office.id,
          },
        });
      }
      await audit({
        organizationId,
        userId: auth.user.id,
        action: "MEETING_ROOM_SEED",
        entity: "MeetingRoom",
        before: null,
        after: { seededCount: sampleRooms.length },
      });

      return NextResponse.json({
        success: true,
        message: "4 Executive Meeting Rooms initialized successfully!",
      });
    }

    if (!name?.trim()) {
      return NextResponse.json({ success: false, error: "Meeting room name is required" }, { status: 400 });
    }

    let finalOfficeId = officeId;
    if (finalOfficeId) {
      const office = await prisma.office.findFirst({
        where: { id: finalOfficeId, branch: { organizationId } },
      });
      if (!office) {
        return NextResponse.json({ success: false, error: "Invalid office ID for your organization" }, { status: 400 });
      }
    } else {
      let office = await prisma.office.findFirst({
        where: { branch: { organizationId } },
      });
      if (!office) {
        let branch = await prisma.branch.create({
          data: { name: "Main Campus", code: "MAIN", organizationId, isMain: true },
        });
        office = await prisma.office.create({
          data: { name: "Main Building - Floor 1", branchId: branch.id },
        });
      }
      finalOfficeId = office.id;
    }

    const room = await prisma.meetingRoom.create({
      data: {
        name: name.trim(),
        officeId: finalOfficeId,
        capacity: Number(capacity) || 6,
        floor: floor?.trim() || "Floor 1",
        amenities: amenities?.trim() || "4K Display, Video Conference Bar, Whiteboard",
        isAvailable: isAvailable !== undefined ? Boolean(isAvailable) : true,
      },
      include: {
        office: true,
        invitations: true,
      },
    });
    await audit({ organizationId, userId: auth.user.id, action: "MEETING_ROOM_CREATED", entity: "MeetingRoom", entityId: room.id, before: null, after: { name: room.name, capacity: room.capacity, floor: room.floor, isAvailable: room.isAvailable } });

    return NextResponse.json({ success: true, data: room });
  } catch (error: unknown) {
    console.error("Meeting room create failed:", error instanceof Error ? error.name : "UnknownError");
    return NextResponse.json({ success: false, error: "Failed to create meeting room" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const auth = await requirePermission("meetingRooms.manage");
    if (auth.response) return auth.response;

    const org = requireOrg(auth.user);
    if (org.response) return org.response;
    const organizationId = org.organizationId;
    const limit = checkRateLimit(`meeting-room-update:${auth.user.id}`, { maxRequests: 30, windowMs: 60_000 });
    if (!limit.allowed) return NextResponse.json({ success: false, error: "Too many meeting-room updates." }, { status: 429 });

    const body = await request.json();
    const parsed = updateRoomSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    const { id, name, capacity, floor, amenities, isAvailable } = parsed.data;

    const existing = await prisma.meetingRoom.findFirst({
      where: { id, office: { branch: { organizationId } } },
    });

    if (!existing) {
      return NextResponse.json({ success: false, error: "Meeting room not found" }, { status: 404 });
    }

    const updated = await prisma.meetingRoom.update({
      where: { id },
      data: {
        ...(name ? { name: name.trim() } : {}),
        ...(capacity !== undefined ? { capacity: Number(capacity) } : {}),
        ...(floor !== undefined ? { floor: floor?.trim() || null } : {}),
        ...(amenities !== undefined ? { amenities: amenities?.trim() || null } : {}),
        ...(isAvailable !== undefined ? { isAvailable: Boolean(isAvailable) } : {}),
      },
      include: { office: true, invitations: true },
    });
    await audit({ organizationId, userId: auth.user.id, action: "MEETING_ROOM_UPDATED", entity: "MeetingRoom", entityId: existing.id, before: { name: existing.name, capacity: existing.capacity, floor: existing.floor, amenities: existing.amenities, isAvailable: existing.isAvailable }, after: { name: updated.name, capacity: updated.capacity, floor: updated.floor, amenities: updated.amenities, isAvailable: updated.isAvailable } });

    return NextResponse.json({ success: true, data: updated });
  } catch (error: unknown) {
    console.error("Meeting room update failed:", error instanceof Error ? error.name : "UnknownError");
    return NextResponse.json({ success: false, error: "Failed to update meeting room" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await requirePermission("meetingRooms.manage");
    if (auth.response) return auth.response;

    const org = requireOrg(auth.user);
    if (org.response) return org.response;
    const organizationId = org.organizationId;
    const limit = checkRateLimit(`meeting-room-delete:${auth.user.id}`, { maxRequests: 30, windowMs: 60_000 });
    if (!limit.allowed) return NextResponse.json({ success: false, error: "Too many meeting-room updates." }, { status: 429 });

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ success: false, error: "Meeting room ID is required" }, { status: 400 });
    }

    const existing = await prisma.meetingRoom.findFirst({
      where: { id, office: { branch: { organizationId } } },
    });

    if (!existing) {
      return NextResponse.json({ success: false, error: "Meeting room not found" }, { status: 404 });
    }

    const activeInvitations = await prisma.invitation.count({
      where: { meetingRoomId: existing.id, deletedAt: null, status: { in: ["PENDING", "APPROVED"] }, scheduledDate: { gte: new Date() } },
    });
    if (activeInvitations > 0) {
      return NextResponse.json({ success: false, error: `Cannot delete room '${existing.name}'. It has ${activeInvitations} active or upcoming invitation(s).`, counts: { activeInvitations } }, { status: 409 });
    }
    const updated = await prisma.meetingRoom.update({ where: { id }, data: { deletedAt: new Date(), isAvailable: false } });
    await audit({ organizationId, userId: auth.user.id, action: "MEETING_ROOM_DELETED", entity: "MeetingRoom", entityId: existing.id, before: { name: existing.name, isAvailable: existing.isAvailable }, after: { deletedAt: updated.deletedAt, isAvailable: false } });

    return NextResponse.json({ success: true, message: "Meeting room deleted successfully" });
  } catch (error: unknown) {
    console.error("Meeting room delete failed:", error instanceof Error ? error.name : "UnknownError");
    return NextResponse.json({ success: false, error: "Failed to delete meeting room" }, { status: 500 });
  }
}
