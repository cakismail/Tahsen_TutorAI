import React, { useEffect, useRef } from 'react';

interface VisualizerProps {
  volume: number;
  isActive: boolean;
}

export const Visualizer: React.FC<VisualizerProps> = ({ volume, isActive }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;

    const render = () => {
      const width = canvas.width;
      const height = canvas.height;
      
      ctx.clearRect(0, 0, width, height);
      
      if (!isActive) {
          // Resting state
          ctx.beginPath();
          ctx.moveTo(0, height / 2);
          ctx.lineTo(width, height / 2);
          ctx.strokeStyle = '#e2e8f0';
          ctx.lineWidth = 2;
          ctx.stroke();
          return;
      }

      const bars = 30;
      const barWidth = width / bars;
      const center = height / 2;

      ctx.fillStyle = '#6366f1'; // Indigo 500

      for (let i = 0; i < bars; i++) {
        // Generate a wave pattern modified by volume
        const time = Date.now() / 100;
        const wave = Math.sin((i / bars) * Math.PI * 2 + time);
        // Base height plus dynamic volume
        const barHeight = Math.max(4, (volume * 100 * (1 + Math.abs(wave))) + 4);
        
        const x = i * barWidth;
        const y = center - barHeight / 2;
        
        // Rounded bars
        ctx.beginPath();
        ctx.roundRect(x + 2, y, barWidth - 4, barHeight, 4);
        ctx.fill();
      }

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [volume, isActive]);

  return (
    <canvas 
        ref={canvasRef} 
        width={300} 
        height={100} 
        className="w-full max-w-xs h-24"
    />
  );
};