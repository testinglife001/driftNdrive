import { useEffect, useRef } from 'react';
import { Canvas, Rect } from 'fabric';

function CanvasEditor() {
  const canvasRef = useRef(null);
  const fabricRef = useRef(null);

  useEffect(() => {
    const canvas = new Canvas(canvasRef.current, {
      width: 900,
      height: 500,
      backgroundColor: '#f5f5f5',
    });

    canvas.add(
      new Rect({
        top: 140,
        left: 180,
        width: 220,
        height: 120,
        fill: '#1e40af',
        rx: 16,
        ry: 16,
      })
    );

    fabricRef.current = canvas;

    return () => {
      canvas.dispose();
      fabricRef.current = null;
    };
  }, []);

  return <canvas ref={canvasRef} />;
}

export default CanvasEditor;
