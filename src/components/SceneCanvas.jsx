import React, { useEffect, useRef, useState } from 'react';
import { createSceneEngine } from '../three/engine.js';

/* The 3D stage. One engine per mount; scenes are swapped without rebuilding
   the WebGL context. */
export default function SceneCanvas({ scene, paused, themeKey, replayKey, buildStep }) {
  const hostRef = useRef(null);
  const labelRef = useRef(null);
  const engineRef = useRef(null);
  const sceneRef = useRef(scene);
  const buildStepRef = useRef(buildStep);
  const [error, setError] = useState(null);
  sceneRef.current = scene;
  buildStepRef.current = buildStep;

  useEffect(() => {
    if (!hostRef.current || !labelRef.current) return;
    let engine;
    try {
      engine = createSceneEngine(hostRef.current, labelRef.current, { paused });
      engineRef.current = engine;
      setError(null);
      if (sceneRef.current) engine.setScene(sceneRef.current, { instant: true });
      if (buildStepRef.current != null) engine.setBuildStep(buildStepRef.current);
    } catch (e) {
      setError(e?.message || 'WebGL is unavailable in this browser.');
      return undefined;
    }
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [themeKey]);

  useEffect(() => {
    if (scene && engineRef.current) engineRef.current.setScene(scene);
  }, [scene]);

  useEffect(() => {
    if (buildStep != null) engineRef.current?.setBuildStep(buildStep);
  }, [buildStep, scene]);

  useEffect(() => {
    engineRef.current?.setPaused(paused);
  }, [paused]);

  useEffect(() => {
    if (replayKey > 0) {
      engineRef.current?.replay();
      if (buildStepRef.current != null) engineRef.current?.setBuildStep(buildStepRef.current);
    }
  }, [replayKey]);

  if (error) {
    return (
      <div className="stage__fallback">
        <strong>The 3D stage needs WebGL.</strong>
        <span>{error}</span>
        <span>The lesson text, code and commands below still work.</span>
      </div>
    );
  }

  return (
    <>
      <div className="stage__canvas" ref={hostRef} style={{ position: 'absolute', inset: 0 }} />
      <div className="stage__labels" ref={labelRef} aria-hidden="true" />
    </>
  );
}