import { describe, expect, it } from "vitest";
import { createEmptyProject } from "../../schemas/project";
import { updateLayerTransform } from "../../rendering/scene/geometry";

describe("canvas transform model", () => {
  it("keeps image transform updates in the project scene", () => {
    const project = createEmptyProject();
    const layer = {
      id: "layer_1",
      name: "Screen",
      type: "image" as const,
      assetId: "asset_1",
      visible: true,
      locked: false,
      transform: { x: 600, y: 337, scaleX: 0.5, scaleY: 0.5, rotation: 0 },
      radius: 0,
      shadow: { blur: 0, offsetX: 0, offsetY: 0, opacity: 0, color: "#000000" },
    };
    const next = updateLayerTransform(
      { ...project, layers: [layer] },
      layer.id,
      { x: 650, scaleX: 0.75, scaleY: 0.75 },
    );

    expect(next.layers[0]?.transform).toMatchObject({
      x: 650,
      scaleX: 0.75,
      scaleY: 0.75,
    });
    expect(layer.transform.x).toBe(600);
  });
});
