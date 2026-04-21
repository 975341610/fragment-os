export type CameraState = {
  x: number;
  y: number;
  scale: number;
};

type TouchPoint = {
  clientX: number;
  clientY: number;
};

export type ClientPointEvent =
  | {
      clientX: number;
      clientY: number;
    }
  | {
      touches?: ArrayLike<TouchPoint>;
      changedTouches?: ArrayLike<TouchPoint>;
    };

export type WheelCameraInput = {
  deltaX: number;
  deltaY: number;
  ctrlKey: boolean;
  metaKey: boolean;
  clientX: number;
  clientY: number;
  rectLeft: number;
  rectTop: number;
};

export function clampPosition(x: number, y: number, width: number, height: number, boardWidth: number, boardHeight: number) {
  return {
    x: Math.max(0, Math.min(boardWidth - width, x)),
    y: Math.max(0, Math.min(boardHeight - height, y))
  };
}

export function getClientPoint(event: ClientPointEvent) {
  if ('clientX' in event && 'clientY' in event) {
    return { x: event.clientX, y: event.clientY };
  }

  const touch = event.changedTouches?.[0] ?? event.touches?.[0];
  return { x: touch?.clientX ?? 0, y: touch?.clientY ?? 0 };
}

export function worldRectToClientRect(
  world: { x: number; y: number; width: number; height: number },
  camera: CameraState,
  viewport: { left: number; top: number }
) {
  const left = viewport.left + camera.x + world.x * camera.scale;
  const top = viewport.top + camera.y + world.y * camera.scale;
  const width = world.width * camera.scale;
  const height = world.height * camera.scale;

  return {
    left,
    top,
    right: left + width,
    bottom: top + height,
    width,
    height
  };
}

export function nextCameraOnWheel(camera: CameraState, input: WheelCameraInput): CameraState {
  if (!input.ctrlKey && !input.metaKey) {
    return {
      ...camera,
      x: camera.x - input.deltaX,
      y: camera.y - input.deltaY
    };
  }

  const px = input.clientX - input.rectLeft;
  const py = input.clientY - input.rectTop;
  const factor = input.deltaY > 0 ? 0.92 : 1.08;
  const nextScale = Math.min(2.2, Math.max(0.5, camera.scale * factor));
  const wx = (px - camera.x) / camera.scale;
  const wy = (py - camera.y) / camera.scale;

  return {
    scale: nextScale,
    x: px - wx * nextScale,
    y: py - wy * nextScale
  };
}
