import { describe, expect, test } from 'vitest';
import { clampPosition, getClientPoint, nextCameraOnWheel, worldRectToClientRect } from '../../src/renderer/features/fragment-os/logic/canvasMath';

describe('canvas math', () => {
  test('clampPosition keeps items inside the board', () => {
    expect(clampPosition(-20, 100, 240, 160, 800, 600)).toEqual({ x: 0, y: 100 });
    expect(clampPosition(700, 500, 240, 160, 800, 600)).toEqual({ x: 560, y: 440 });
  });

  test('getClientPoint reads pointer coordinates', () => {
    expect(getClientPoint({ clientX: 120, clientY: 80 })).toEqual({ x: 120, y: 80 });
  });

  test('getClientPoint falls back to touch coordinates', () => {
    expect(
      getClientPoint({
        touches: [{ clientX: 10, clientY: 20 }],
        changedTouches: []
      })
    ).toEqual({ x: 10, y: 20 });
  });

  test('wheel without modifier pans the camera', () => {
    expect(
      nextCameraOnWheel(
        { x: 100, y: 200, scale: 1 },
        {
          deltaX: 30,
          deltaY: -50,
          ctrlKey: false,
          metaKey: false,
          clientX: 400,
          clientY: 300,
          rectLeft: 0,
          rectTop: 0
        }
      )
    ).toEqual({ x: 70, y: 250, scale: 1 });
  });

  test('wheel with modifier zooms around the cursor', () => {
    const next = nextCameraOnWheel(
      { x: -200, y: -100, scale: 1 },
      {
        deltaX: 0,
        deltaY: -120,
        ctrlKey: true,
        metaKey: false,
        clientX: 300,
        clientY: 200,
        rectLeft: 0,
        rectTop: 0
      }
    );

    expect(next.scale).toBeGreaterThan(1);
    expect(next.x).not.toBe(-200);
    expect(next.y).not.toBe(-100);
  });

  test('worldRectToClientRect converts board coordinates into viewport client coordinates', () => {
    expect(
      worldRectToClientRect(
        { x: 540, y: 80, width: 480, height: 120 },
        { x: -200, y: -120, scale: 1 },
        { left: 0, top: 0 }
      )
    ).toEqual({
      left: 340,
      top: -40,
      right: 820,
      bottom: 80,
      width: 480,
      height: 120
    });
  });
});
