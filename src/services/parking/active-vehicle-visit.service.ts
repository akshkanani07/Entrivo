import "server-only";
import { Prisma } from "@prisma/client";
import { activeVisitWhere } from "@/lib/visit-predicates";

type VehicleVisitLookupClient = Pick<Prisma.TransactionClient, "$queryRaw" | "checkIn">;

export async function findActiveVisitByPlate(
  client: VehicleVisitLookupClient,
  organizationId: string,
  normalizedPlate: string
) {
  const vehicles = await client.$queryRaw<Array<{ id: string; visitorId: string | null }>>`
    SELECT "id", "visitorId"
    FROM "Vehicle"
    WHERE "organizationId" = ${organizationId}
      AND UPPER(REGEXP_REPLACE("plateNumber", '[[:space:]-]', '', 'g')) = ${normalizedPlate}
  `;
  if (!vehicles.length) return null;

  const vehicleIds = vehicles.map((vehicle) => vehicle.id);
  const visitorIds = [...new Set(vehicles.flatMap((vehicle) => vehicle.visitorId ? [vehicle.visitorId] : []))];
  return client.checkIn.findFirst({
    where: {
      ...activeVisitWhere(),
      visitor: { organizationId },
      OR: [
        { vehicleId: { in: vehicleIds } },
        ...(visitorIds.length ? [{ visitorId: { in: visitorIds } }] : []),
      ],
    },
    select: {
      id: true,
      visitorId: true,
      badgeNumber: true,
      visitor: { select: { name: true } },
    },
  });
}
