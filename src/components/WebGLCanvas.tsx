import React, { useEffect, useRef } from 'react';
import { GameManager } from '../game/core/GameManager';

interface WebGLCanvasProps {
  gameManager: GameManager;
}

export const WebGLCanvas: React.FC<WebGLCanvasProps> = ({ gameManager }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    void gameManager.mountCanvas(el);

    return () => {
      gameManager.unmountCanvas();
    };
  }, [gameManager]);

  return (
    <div
      ref={mountRef}
      data-testid="webgl-canvas-container"
      className="fixed inset-0 w-full h-full overflow-hidden bg-[#080B10] touch-none cursor-grab active:cursor-grabbing"
    />
  );
};
