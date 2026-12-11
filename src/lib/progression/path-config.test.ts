import { describe, it, expect } from "vitest";
import {
  NODE_COLOR_CLASSES,
  defaultVehicleStyleForLevel,
  parseNodeColor,
  parseNodeScenery,
  parseProgressionIcon,
  parseRoadStyle,
  parseSectorScenery,
  parseSectorTheme,
  parseVehicleStyle,
  roadStyleSchema,
  sectorThemeSchema,
  vehicleStyleSchema,
} from "./path-config";
import {
  themeColorForIndex,
  themeColorForNode,
} from "@/services/progression/player-view";

describe("path-config", () => {
  it("parses valid road styles and falls back to asphalt", () => {
    expect(parseRoadStyle("trail")).toBe("trail");
    expect(parseRoadStyle("neon")).toBe("neon");
    expect(parseRoadStyle("minimal")).toBe("minimal");
    expect(parseRoadStyle("unknown")).toBe("asphalt");
    expect(parseRoadStyle(null)).toBe("asphalt");
    expect(roadStyleSchema.safeParse("asphalt").success).toBe(true);
    expect(roadStyleSchema.safeParse("dirt").success).toBe(false);
  });

  it("parses vehicle styles and picks solo rescuer for GQS/PSC and ambulance for PSE1/PSE2", () => {
    expect(defaultVehicleStyleForLevel("GQS")).toBe("rescuer");
    expect(defaultVehicleStyleForLevel("PSC")).toBe("rescuer");
    expect(defaultVehicleStyleForLevel("SST")).toBe("rescuer");
    expect(defaultVehicleStyleForLevel("PSE1")).toBe("ambulance");
    expect(defaultVehicleStyleForLevel("PSE2")).toBe("ambulance");

    expect(parseVehicleStyle("rescuer", "PSE1")).toBe("rescuer");
    expect(parseVehicleStyle("ambulance", "GQS")).toBe("ambulance");
    expect(parseVehicleStyle(null, "PSC")).toBe("rescuer");
    expect(parseVehicleStyle("invalid", "PSE2")).toBe("ambulance");
    expect(vehicleStyleSchema.safeParse("rescuer").success).toBe(true);
    expect(vehicleStyleSchema.safeParse("helicopter").success).toBe(false);
  });

  it("parses valid sector themes and scenery kinds with safe fallbacks", () => {
    expect(parseSectorTheme("rose")).toBe("rose");
    expect(parseSectorTheme("cyan")).toBe("cyan");
    expect(parseSectorTheme("invalid")).toBe("sky");
    expect(sectorThemeSchema.safeParse("indigo").success).toBe(true);

    expect(parseSectorScenery("cones")).toBe("cones");
    expect(parseSectorScenery("none")).toBe("none");
    expect(parseSectorScenery("bogus")).toBe("auto");

    expect(parseNodeScenery("medkit")).toBe("medkit");
    expect(parseNodeScenery("stretcher")).toBe("stretcher");
    expect(parseNodeScenery("oxygen")).toBe("oxygen");
    expect(parseNodeScenery("bavu")).toBe("bavu");
    expect(parseNodeScenery("tourniquet")).toBe("tourniquet");
    expect(parseNodeScenery("spineboard")).toBe("spineboard");
    expect(parseNodeScenery("none")).toBe("none");
    expect(parseNodeScenery("invalid")).toBeNull();
    expect(parseNodeScenery(null)).toBeNull();
  });

  it("parses progression icons and node colors or returns null", () => {
    expect(parseProgressionIcon("ambulance")).toBe("ambulance");
    expect(parseProgressionIcon("phone")).toBe("phone");
    expect(parseProgressionIcon("invalid")).toBeNull();
    expect(parseProgressionIcon(undefined)).toBeNull();

    expect(parseNodeColor("rose")).toBe("rose");
    expect(parseNodeColor("teal")).toBe("teal");
    expect(parseNodeColor("invalid")).toBeNull();
  });

  it("uses custom node color when valid and falls back to index color", () => {
    expect(themeColorForNode("rose", 0)).toBe(NODE_COLOR_CLASSES.rose);
    expect(themeColorForNode("teal", 1)).toBe(NODE_COLOR_CLASSES.teal);
    expect(themeColorForNode(null, 2)).toBe(themeColorForIndex(2));
    expect(themeColorForNode("invalid", 3)).toBe(themeColorForIndex(3));
  });
});
