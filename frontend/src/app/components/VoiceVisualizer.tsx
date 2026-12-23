"use client";

import { useEffect, useRef } from "react";

interface VoiceVisualizerProps {
  active?: boolean;
  stream?: MediaStream | null;
  className?: string;
}

export default function VoiceVisualizer({
  active = false,
  stream = null,
  className = "",
}: VoiceVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;

    if (!canvas || !active || !stream) {
      const context = canvas?.getContext("2d");

      if (context && canvas) {
        context.clearRect(0, 0, canvas.width, canvas.height);
      }

      return;
    }

    const AudioContextConstructor =
      window.AudioContext ||
      (
        window as Window & {
          webkitAudioContext?: typeof AudioContext;
        }
      ).webkitAudioContext;

    if (!AudioContextConstructor) return;

    const audioContext = new AudioContextConstructor();
    const analyser = audioContext.createAnalyser();

    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.82;

    const source = audioContext.createMediaStreamSource(stream);

    source.connect(analyser);

    const context = canvas.getContext("2d");

    if (!context) {
      void audioContext.close();
      return;
    }

    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const width = canvas.width;
    const height = canvas.height;

    const barWidth = (width / bufferLength) * 2.5;

    let x = 0;

    const draw = () => {
      animationRef.current = requestAnimationFrame(draw);

      analyser.getByteFrequencyData(dataArray);

      context.clearRect(0, 0, width, height);

      x = 0;

      for (let i = 0; i < bufferLength; i++) {
        const value = dataArray[i] ?? 0;

        const barHeight = value / 2;

        const red = Math.min(
          255,
          40 + value + 25 * (i / bufferLength)
        );

        const green = Math.min(
          255,
          120 + 135 * (i / bufferLength)
        );

        context.fillStyle =
          `rgb(${Math.round(red)},${Math.round(green)},220)`;

        context.fillRect(
          x,
          height - barHeight,
          barWidth,
          barHeight
        );

        x += barWidth + 1;
      }
    };

    void audioContext.resume().catch(() => {
      // Ignore browser resume errors.
    });

    draw();

    return () => {
      if (animationRef.current !== null) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = null;
      }

      source.disconnect();
      analyser.disconnect();

      void audioContext.close();
    };
  }, [active, stream]);

  return (
    <canvas
      ref={canvasRef}
      width={400}
      height={80}
      role="img"
      aria-label="Live microphone audio visualizer"
      className={`h-16 w-full ${className}`}
    />
  );
}
