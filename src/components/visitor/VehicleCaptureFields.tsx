"use client";

import { useMemo, useState } from "react";
import { Check, ChevronDown, Plus, CarFront } from "lucide-react";
import { VehicleType } from "@prisma/client";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/checkbox";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  displayPlateNumber,
  isValidForeignPlateNumber,
  isValidIndianPlateNumber,
  normalizePlateNumber,
} from "@/lib/plate";

export type CapturedVehicle = {
  vehicleId?: string;
  type: "CAR" | "BIKE" | "EV" | "OTHER";
  plateNumber: string;
  plateDisplay: string;
  otherPlate: boolean;
};

export type SavedVehicleOption = {
  id: string;
  plateDisplay: string;
  type: string;
};

export function VehicleCaptureFields({
  enabled,
  onEnabledChange,
  value,
  onChange,
  savedVehicles = [],
  copy,
}: {
  enabled: boolean;
  onEnabledChange: (enabled: boolean) => void;
  value: CapturedVehicle | null;
  onChange: (value: CapturedVehicle | null) => void;
  savedVehicles?: SavedVehicleOption[];
  copy: {
    arrivingByVehicle: string;
    vehicleType: string;
    plateNumber: string;
    otherPlate: string;
    savedVehicle: string;
    addNewVehicle: string;
    normalizationPreview: string;
    invalidIndianPlate: string;
    invalidForeignPlate: string;
  };
}) {
  const [savedPickerOpen, setSavedPickerOpen] = useState(false);
  const [savedMode, setSavedMode] = useState(true);
  const type = value?.type ?? "CAR";
  const plateDisplay = value?.plateDisplay ?? "";
  const otherPlate = value?.otherPlate ?? false;

  const normalized = normalizePlateNumber(plateDisplay);
  const preview = normalized ? displayPlateNumber(normalized) : "";
  const validationError = useMemo(() => {
    if (!enabled || !plateDisplay.trim()) return "";
    return (otherPlate ? isValidForeignPlateNumber : isValidIndianPlateNumber)(plateDisplay)
      ? ""
      : otherPlate
        ? copy.invalidForeignPlate
        : copy.invalidIndianPlate;
  }, [copy.invalidForeignPlate, copy.invalidIndianPlate, enabled, otherPlate, plateDisplay]);

  const update = (next: Partial<CapturedVehicle>) => {
    onChange({
      vehicleId: next.vehicleId,
      type: next.type ?? type,
      plateNumber: normalizePlateNumber(next.plateDisplay ?? plateDisplay),
      plateDisplay: next.plateDisplay ?? plateDisplay,
      otherPlate: next.otherPlate ?? otherPlate,
    });
  };

  const selectSaved = (vehicle: SavedVehicleOption) => {
    onChange({
      vehicleId: vehicle.id,
      type: vehicle.type as CapturedVehicle["type"],
      plateNumber: normalizePlateNumber(vehicle.plateDisplay),
      plateDisplay: vehicle.plateDisplay,
      otherPlate: false,
    });
    setSavedMode(true);
    setSavedPickerOpen(false);
  };

  return (
    <section className="space-y-4 rounded-xl border border-border bg-muted/30 p-4">
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor="vehicle-capture-switch" className="flex items-center gap-2 text-sm font-medium">
          <CarFront aria-hidden="true" className="h-4 w-4 text-muted-foreground" />
          {copy.arrivingByVehicle}
        </Label>
        <Switch
          id="vehicle-capture-switch"
          checked={enabled}
          onCheckedChange={(checked) => {
            onEnabledChange(checked);
            if (!checked) onChange(null);
          }}
        />
      </div>

      {enabled && (
        <div className="space-y-4">
          {savedVehicles.length > 0 && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
              {savedMode ? (
                <Popover open={savedPickerOpen} onOpenChange={setSavedPickerOpen}>
                  <PopoverTrigger asChild>
                    <Button type="button" variant="outline" role="combobox" aria-expanded={savedPickerOpen} className="h-10 min-w-0 justify-between font-normal">
                      <span className="truncate">{value?.plateDisplay || copy.savedVehicle}</span>
                      <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent align="start" className="w-[--radix-popover-trigger-width] p-0">
                    <Command>
                      <CommandInput placeholder={copy.savedVehicle} />
                      <CommandList>
                        <CommandEmpty>{copy.addNewVehicle}</CommandEmpty>
                        <CommandGroup>
                          {savedVehicles.map((vehicle) => (
                            <CommandItem
                              key={vehicle.id}
                              value={`${vehicle.plateDisplay} ${vehicle.type}`}
                              onSelect={() => selectSaved(vehicle)}
                            >
                              <span className="min-w-0 flex-1">
                                <span className="block text-sm font-medium">{vehicle.plateDisplay}</span>
                                <span className="text-xs text-muted-foreground">{vehicle.type}</span>
                              </span>
                              {value?.vehicleId === vehicle.id && <Check aria-hidden="true" className="h-4 w-4 text-primary" />}
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              ) : null}
              <Button type="button" variant={savedMode ? "ghost" : "outline"} size="sm" onClick={() => {
                setSavedMode(false);
                onChange(null);
              }}>
                <Plus aria-hidden="true" className="h-4 w-4" />
                {copy.addNewVehicle}
              </Button>
            </div>
          )}

          {(!savedVehicles.length || !savedMode) && (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="vehicle-capture-type">{copy.vehicleType}</Label>
                  <Select value={type} onValueChange={(vehicleType) => update({ type: vehicleType as VehicleType })}>
                    <SelectTrigger id="vehicle-capture-type" aria-label={copy.vehicleType}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(["CAR", "BIKE", "EV", "OTHER"] as const).map((vehicleType) => (
                        <SelectItem key={vehicleType} value={vehicleType}>{vehicleType}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="vehicle-capture-plate">{copy.plateNumber}</Label>
                  <Input
                    id="vehicle-capture-plate"
                    value={plateDisplay}
                    maxLength={24}
                    autoComplete="off"
                    aria-invalid={Boolean(validationError)}
                    onChange={(event) => update({ plateDisplay: event.target.value })}
                  />
                  {preview && (
                    <p className="text-xs text-muted-foreground">{copy.normalizationPreview}: <span className="font-mono text-foreground">{normalized}</span></p>
                  )}
                  {validationError && <p role="alert" className="text-xs text-destructive">{validationError}</p>}
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <Checkbox
                  checked={otherPlate}
                  onCheckedChange={(checked) => update({ otherPlate: checked === true })}
                />
                {copy.otherPlate}
              </label>
            </>
          )}
        </div>
      )}
    </section>
  );
}
