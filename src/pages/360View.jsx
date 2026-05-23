import React, { useEffect, useState, useRef } from 'react';
import axios from 'axios';
import { useParams } from 'react-router-dom';
import * as THREE from 'three'; 


// --- 🛰️ HOTSPOT RENDERING OVERLAY ---
const HotspotLayer = React.memo(({ hotspots, camera, projectData, onNavigate }) => {
    return (
        <>
            {hotspots.map((hs, idx) => {
                let relYaw = hs.yaw - camera.yaw;
                let relPitch = hs.pitch - camera.pitch;

                while (relYaw > 180) relYaw -= 360;
                while (relYaw < -180) relYaw += 360;

                if (Math.abs(relYaw) > 45 || Math.abs(relPitch) > 35) return null;

                const leftPos = 50 + (relYaw / 37.5) * 50; 
                const topPos = 50 + (relPitch / 25) * 50;
                const destRoom = projectData.sections[0].rooms.find(r => r.id === hs.target_room_id);

                return (
                    <button
                        key={`${hs.target_room_id}-${idx}`}
                        onClick={(e) => {
                            e.stopPropagation();
                            onNavigate(hs.target_room_id);
                        }}
                        style={{
                            position: 'absolute',
                            left: `${leftPos}%`,
                            top: `${topPos}%`,
                            transform: 'translate(-50%, -50%)',
                            cursor: 'pointer',
                            pointerEvents: 'auto',
                            zIndex: 2000,
                            background: 'none',
                            border: 'none',
                            padding: 0
                        }}
                    >
                        <div style={styles.cleanPill}>
                            {destRoom?.title || "Next Space"}
                        </div>
                    </button>
                );
            })}
        </>
    );
}, (prevProps, nextProps) => {
    return (
        prevProps.camera.yaw === nextProps.camera.yaw &&
        prevProps.camera.pitch === nextProps.camera.pitch &&
        prevProps.hotspots === nextProps.hotspots
    );
});

// --- 🎮 MAIN 360 INTERACTIVE COMPONENT ---
const ThreeSixtyViewer = ({ API_BASE }) => {
    const BASE_IP = API_BASE;
    const API_ENGINE = `${BASE_IP}/engine`;
    const API_PROJECTS = `${BASE_IP}/projects`;
  
    const [showDescription, setShowDescription] = useState(true);
    const [showFinishModal, setShowFinishModal] = useState(false);
    const [isTransitioning, setIsTransitioning] = useState(false);
    const { activeProjectId } = useParams(); 
    const [currentRoomId, setCurrentRoomId] = useState(1);
    const [projectData, setProjectData] = useState(null);
    
    const [camera, setCamera] = useState({ yaw: 0, pitch: 0 });
    const lastMoveTime = useRef(0);
    const requestRef = useRef();
    
    // 🕹️ INTERACTIVE REFS
    const isDragging = useRef(false);
    const previousMousePosition = useRef({ x: 0, y: 0 });
    const currentCoords = useRef({ yaw: 0, pitch: 0 });
    const targetCoords = useRef({ yaw: 0, pitch: 0 });
    
    const componentMounted = useRef(false);

    // 🌐 THREE.js LAYOUT MOUNT ATTACHMENT ANCHORS
    const viewportRef = useRef(null);
    const mountRef = useRef(null);
    const sceneRef = useRef(null);
    const cameraRef = useRef(null);
    const rendererRef = useRef(null);
    const sphereRef = useRef(null);
    const textureLoaderRef = useRef(new THREE.TextureLoader());

    // 🛠️ UI WORKSPACE STATUS VISIBILITY SWITCHES
    const [controlsVisible, setControlsVisible] = useState(false);
    const [isMeasurementModeActive, setIsMeasurementModeActive] = useState(false);
    const [activeMeasurement, setActiveMeasurement] = useState(null);
    const [isDimmed, setIsDimmed] = useState(false); 

    // 📐 STATE MACHINE WIZARD
    const [measurementStep, setMeasurementStep] = useState(0); 
    const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
    const [viewZoomScale, setViewZoomScale] = useState(1.0); 

    const activeRoom = projectData?.sections?.[0]?.rooms.find(r => r.id === currentRoomId);

    // 🗃️ LOADING PROJECT ASSETS FROM MANIFEST PROFILE
    const loadTourData = async () => {
        if (!activeProjectId || activeProjectId === "undefined") return;
        try {
            const response = await axios.get(`${API_PROJECTS}/${activeProjectId}`);
            setProjectData(response.data);
            setIsDimmed(false);
            setIsMeasurementModeActive(false);
            setMeasurementStep(0);
            if (response.data.sections?.[0]?.rooms) {
                await axios.post(`${API_ENGINE}/feed`, {
                    project_id: activeProjectId,
                    rooms: response.data.sections[0].rooms
                });
            }
            componentMounted.current = true;
        } catch (err) { console.error("❌ Error loading tour manifest assets:", err); }
    };

    useEffect(() => { loadTourData(); }, [activeProjectId]);

    // ⚙️ INITIALIZE THREE.JS CONTAINER CONTEXTS
    // ⚙️ INITIALIZE THREE.JS CONTAINER CONTEXTS
useEffect(() => {
    if (!projectData || !mountRef.current) return;

    // Use strict window metrics to bypass emulator layout blocks
    const width = window.innerWidth;
    const height = window.innerHeight;

    const scene = new THREE.Scene();
    const camera3D = new THREE.PerspectiveCamera(75, width / height, 0.1, 1000);
    camera3D.position.set(0, 0, 0);

    // 🚀 FIX: alpha and preserveDrawingBuffer forces Chrome to keep the texture alive during emulation drops
    const renderer = new THREE.WebGLRenderer({ 
        antialias: true, 
        alpha: true, 
        powerPreference: "high-performance",
        preserveDrawingBuffer: true 
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    
    mountRef.current.innerHTML = "";
    mountRef.current.appendChild(renderer.domElement);

    const geometry = new THREE.SphereGeometry(500, 60, 40);
    geometry.scale(-1, 1, 1); 

    const material = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const sphere = new THREE.Mesh(geometry, material);
    scene.add(sphere);

    sceneRef.current = scene;
    cameraRef.current = camera3D;
    rendererRef.current = renderer;
    sphereRef.current = sphere;

    // If an image was already loaded before this re-render, restore it immediately
    if (activeRoom) {
        const baseEndpoint = import.meta.env.VITE_IMAGE_BASE_URL || "http://localhost:8000/static/";
        textureLoaderRef.current.load(`${baseEndpoint}${activeRoom.image_path}`, (texture) => {
            sphere.material.map = texture;
            sphere.material.needsUpdate = true;
        });
    }

    const renderLoop = () => {
        requestRef.current = requestAnimationFrame(renderLoop);

        const lerpFactor = 0.15;
        currentCoords.current.yaw += (targetCoords.current.yaw - currentCoords.current.yaw) * lerpFactor;
        currentCoords.current.pitch += (targetCoords.current.pitch - currentCoords.current.pitch) * lerpFactor;

        setCamera({ yaw: currentCoords.current.yaw, pitch: currentCoords.current.pitch });

        const phi = THREE.MathUtils.degToRad(90 - currentCoords.current.pitch);
        const theta = THREE.MathUtils.degToRad(currentCoords.current.yaw);

        const lookTarget = new THREE.Vector3();
        lookTarget.x = 500 * Math.sin(phi) * Math.sin(theta);
        lookTarget.y = 500 * Math.cos(phi);
        lookTarget.z = 500 * Math.sin(phi) * Math.cos(theta);

        camera3D.lookAt(lookTarget);
        renderer.render(scene, camera3D);
    };
    requestRef.current = requestAnimationFrame(renderLoop);

    const handleResize = () => {
        if (!mountRef.current || !cameraRef.current || !rendererRef.current) return;
        
        const w = window.innerWidth;
        const h = window.innerHeight;
        
        console.log(`📱 [Dynamic Window Event] Width: ${w}px | Height: ${h}px`);

        const aspect = w / h;
        cameraRef.current.aspect = aspect;
        
        if (aspect < 1) {
            cameraRef.current.fov = 72 + (1.2 - aspect) * 32; 
        } else {
            cameraRef.current.fov = 70; 
        }
        
        cameraRef.current.updateProjectionMatrix();
        rendererRef.current.setSize(w, h);
        rendererRef.current.render(scene, camera3D); // Force direct pixel reprint execution
    };
    
    window.addEventListener('resize', handleResize);

    return () => {
        cancelAnimationFrame(requestRef.current);
        window.removeEventListener('resize', handleResize);
        geometry.dispose();
        material.dispose();
    };
}, [projectData, currentRoomId]); // 🚀 FIX: Adding currentRoomId forces context recovery on layout state updates!
    // 🔄 RE-LOAD SPHERICAL MAP PANORAMA GRAPHICS ON ROOM JUMPS
    // 🔄 RE-LOAD SPHERICAL MAP PANORAMA GRAPHICS ON ROOM JUMPS
// 🔄 RE-LOAD SPHERICAL MAP PANORAMA GRAPHICS ON ROOM JUMPS (NATIVE BLOB FETCH VERSION)
useEffect(() => {
    if (!activeRoom || !sphereRef.current) return;

    const baseEndpoint = import.meta.env.VITE_IMAGE_BASE_URL || "http://localhost:8000/static/";
    const fullTexturePath = `${baseEndpoint}${activeRoom.image_path}`;

    console.log("🎯 Downloading raw image blob across secure tunnel:", fullTexturePath);

    // 🚀 THE ULTIMATE BYPASS PIPELINE: Use a native fetch request to force network compliance
    const downloadAndApplyTexture = async () => {
        try {
            const response = await fetch(fullTexturePath, {
                method: 'GET',
                headers: {
                    // 1. Force ngrok to skip its interstitial dashboard warning page completely
                    'ngrok-skip-browser-warning': 'true',
                    // 2. Tell your backend explicitly that you are seeking image asset streams
                    'Accept': 'image/jpeg,image/png,image/*'
                }
            });

            // If the server drops the ball or returns a 404/500 HTML format error:
            if (!response.ok) {
                throw new Error(`Server returned status code: ${response.status}. Your file path might be incorrect.`);
            }

            // Convert the successful binary stream into an in-memory image pointer
            const imageBlob = await response.blob();
            const objectURL = URL.createObjectURL(imageBlob);

            // Feed the object URL directly to the Three.js loader engine
            const loader = new THREE.TextureLoader();
            loader.load(objectURL, (texture) => {
                texture.colorSpace = THREE.SRGBColorSpace;
                texture.minFilter = THREE.LinearFilter;
                texture.generateMipmaps = false;

                // Bind the downloaded frame to your panoramic sphere mesh
                sphereRef.current.material.map = texture;
                sphereRef.current.material.needsUpdate = true;
                
                // Free up the browser memory pointer now that the texture is loaded in the GPU cache
                URL.revokeObjectURL(objectURL);

                // Force paint sync refresh update
                if (rendererRef.current && sceneRef.current && cameraRef.current) {
                    rendererRef.current.render(sceneRef.current, cameraRef.current);
                }
                console.log("⚡ 360 view canvas surface updated successfully!");
            });

        } catch (err) {
            console.error("❌ CRITICAL TUNNEL FETCH CATASTROPHE:", err.message);
        }
    };

    downloadAndApplyTexture();
}, [currentRoomId, projectData]);
useEffect(() => {
    const loadTourMetadata = async () => {
        // Fallback placeholder safety step if parameter path is empty
        const currentTargetId = activeProjectId || "5b6858bc";
        
        console.log(`📡 Fetching manifest structural maps for Project ID: ${currentTargetId}`);
        
        try {
            // 🚀 Hits your live backend tunnel with the dynamic project ID token
            const response = await axios.get(`${import.meta.env.VITE_API_BASE_URL}/api/projects/${currentTargetId}`);
            setProjectData(response.data);
            
            // Set the initial room once data returns safely
            if (response.data.sections?.[0]?.rooms?.length > 0) {
                setCurrentRoomId(response.data.sections[0].rooms[0].id);
            }
        } catch (err) {
            console.error("❌ Failed to resolve dynamic tour manifest:", err);
        }
    };

    loadTourMetadata();
}, [activeProjectId]); // 🚀 Re-runs automatically if the user changes the URL path hash!

    // 🔄 CAMERA AND INTERACTION EVENTS MANAGEMENT LAYER
    const handleMouseDown = (e) => {
        if (isMeasurementModeActive) return; 
        isDragging.current = true;
        previousMousePosition.current = { x: e.clientX, y: e.clientY };
    };

    const handleMouseMoveGlobal = (e) => {
        if (isMeasurementModeActive) {
            const rect = viewportRef.current?.getBoundingClientRect();
            if (rect) {
                setTooltipPos({
                    x: e.clientX - rect.left + 15,
                    y: e.clientY - rect.top + 15
                });
            }
        }

        if (!isDragging.current || isMeasurementModeActive) return;

        const deltaX = e.clientX - previousMousePosition.current.x;
        const deltaY = e.clientY - previousMousePosition.current.y;
        previousMousePosition.current = { x: e.clientX, y: e.clientY };

        lastMoveTime.current = Date.now();

        targetCoords.current = {
            yaw: targetCoords.current.yaw - deltaX * 0.15,
            pitch: Math.max(-85, Math.min(85, targetCoords.current.pitch + deltaY * 0.15))
        };
    };

    const handleMouseUpGlobal = () => { isDragging.current = false; };

    const handleCanvasClick = async (event) => {
        if (!isMeasurementModeActive || measurementStep >= 3) return; 

        const rect = viewportRef.current.getBoundingClientRect();
        const clickX = event.clientX - rect.left;
        const clickY = event.clientY - rect.top;
        
        try {
            await axios.post(`${API_ENGINE}/click_measure`, {
                x: clickX, 
                y: clickY, 
                width: rect.width, 
                height: rect.height
            });

            if (measurementStep === 1) setMeasurementStep(2);
            else if (measurementStep === 2) setMeasurementStep(3); 
        } catch (error) { console.error("❌ Click measurement route crash:", error); }
    };

    const triggerCalculationBake = async () => {
        try {
            await axios.post(`${API_ENGINE}/compute_manual`);
            const stateRes = await axios.get(`${API_ENGINE}/camera_state`);
            if (stateRes.data.latest_measurement) {
                setActiveMeasurement(stateRes.data.latest_measurement);
                setMeasurementStep(4);
            }
            setIsDimmed(false); 
        } catch (e) { console.error("Calculation transmission execution drop failed:", e); }
    };

    const triggerClearFlush = async () => {
        try {
            await axios.post(`${API_ENGINE}/clear_measurements`);
            setActiveMeasurement(null);
            if (isMeasurementModeActive) {
                setMeasurementStep(1); 
                setIsDimmed(true);
            } else {
                setMeasurementStep(0);
                setIsDimmed(false);
            }
        } catch (e) { console.error("Flush vector trace queue error:", e); }
    };

    useEffect(() => {
        if (!componentMounted.current) return;

        if (isMeasurementModeActive) {
            setIsDimmed(true);
            setMeasurementStep(1);
            setActiveMeasurement(null);
        } else {
            triggerClearFlush();
            setIsDimmed(false);
            setMeasurementStep(0);
        }
    }, [isMeasurementModeActive]);

    useEffect(() => {
        const handleScroll = (e) => {
            if (isMeasurementModeActive) return;
            e.preventDefault();
            const zoomDelta = e.deltaY < 0 ? 0.15 : -0.15;
            setViewZoomScale(prev => Math.max(1.0, Math.min(3.5, prev + zoomDelta)));
        };

        window.addEventListener('mousemove', handleMouseMoveGlobal);
        window.addEventListener('mouseup', handleMouseUpGlobal);
        
        const currentViewport = viewportRef.current;
        if (currentViewport) {
            currentViewport.addEventListener('wheel', handleScroll, { passive: false });
        }

        return () => {
            window.removeEventListener('mousemove', handleMouseMoveGlobal);
            window.removeEventListener('mouseup', handleMouseUpGlobal);
            if (currentViewport) {
                currentViewport.removeEventListener('wheel', handleScroll);
            }
        };
    }, [API_ENGINE, isMeasurementModeActive]);
    // 📡 CONTINUOUS STATE SYNCHRONIZATION OVER LIVE TUNNEL PIPE
useEffect(() => {
    let trackingTimerId;

    const syncSystemState = async () => {
        try {
            const baseApi = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";
            const response = await axios.get(`${baseApi}/api/engine/camera_state`);
            
            // 🚀 Extract live orientation targets from your ASUS TUF's GPU process engine
            const { yaw, pitch, current_index } = response.data;
            
            // If the backend process flags a room swap state adjustment, update your React component context
            if (projectData && projectData.sections?.[0]?.rooms) {
                const activeRoomsList = projectData.sections[0].rooms;
                if (activeRoomsList[current_index] && currentRoomId !== activeRoomsList[current_index].id) {
                    console.log(`🔄 Engine executed jump room index transition: ${current_index}`);
                    setCurrentRoomId(activeRoomsList[current_index].id);
                }
            }
            
        } catch (err) {
            console.warn("⚠️ State synchronization loop dropped frames over network barrier:", err.message);
        }
    };

    // Poll the backend process cache layer every 50ms for low-latency hotspot tracking alignment
    trackingTimerId = setInterval(syncSystemState, 50);

    return () => clearInterval(trackingTimerId);
}, [currentRoomId, projectData]);

    const handleCenter = () => {
        setViewZoomScale(1.0);
        targetCoords.current = { yaw: 0, pitch: 0 };
    };
    
    const handleNextRoom = async () => {
        setIsTransitioning(true);
        setViewZoomScale(1.0);
        
        setTimeout(async () => {
            try {
                const response = await axios.post(`${API_ENGINE}/next`);
                if (response.data.is_finished) {
                    setShowFinishModal(true); 
                } else {
                    setCurrentRoomId(response.data.current_index + 1);
                }
            } catch (err) { 
                console.error("Navigation error:", err); 
            } finally { 
                setTimeout(() => setIsTransitioning(false), 50);
            }
        }, 400);
    };

    const handleRestart = async () => {
        try {
            await axios.post(`${API_ENGINE}/restart`);
            setShowFinishModal(false);
            setCurrentRoomId(1);
            targetCoords.current = { yaw: 0, pitch: 0 };
            setViewZoomScale(1.0);
        } catch (err) { console.error("Restart endpoint communication failure:", err); }
    };

    const handleHotspotClick = async (targetId) => {
        setIsTransitioning(true);
        setViewZoomScale(1.0); 
        setTimeout(async () => {
            try {
                await axios.post(`${API_ENGINE}/goto/${targetId}`);
                setCurrentRoomId(parseInt(targetId)); 
            } catch (err) { 
                console.error("Hotspot jump execution crash:", err); 
            } finally { 
                setTimeout(() => setIsTransitioning(false), 50);
            }
        }, 400); 
    };

    if (!projectData) return <div style={styles.loading}>Loading 360 PropTech Engine Viewport...</div>;
  
    return (
        <div style={styles.fullScreenContainer}>
            
            {/* 🌐 CORE CONTAINER VIEWPORT */}
            <div 
                ref={viewportRef}
                onMouseDown={handleMouseDown}
                onPointerDown={(e) => {
                    if (isMeasurementModeActive) handleCanvasClick(e);
                }}
                style={styles.viewport} 
                className={`room-transition ${isTransitioning ? 'fade-out' : 'fade-in'}`}
            >
                {/* 🚀 THREE.JS CANVAS DISPLAY LAYER */}
                <div 
                    ref={mountRef} 
                    style={{ 
                        width: '100vw', 
                        height: '100dvh',
                        transform: `scale(${viewZoomScale})`,
                        transformOrigin: 'center center',
                        transition: 'transform 0.15s cubic-bezier(0.25, 1, 0.5, 1)'
                    }} 
                />

                {/* 💡 SAFE DIMMING OVERLAY SHIELD */}
                <div style={{
                    ...styles.dimOverlayShield,
                    opacity: isDimmed ? 0.55 : 0, 
                    visibility: isDimmed ? 'visible' : 'hidden' 
                }} />
                
                {/* 🔌 HOTSPOTS LAYER */}
                <div style={styles.hotspotOverlay}>
                    <HotspotLayer 
                        hotspots={activeRoom?.hotspots || []} 
                        camera={camera} 
                        projectData={projectData} 
                        onNavigate={handleHotspotClick} 
                    />
                </div>

                {/* 📐 FLOATING MARKER TOOLTIPS */}
                {isMeasurementModeActive && measurementStep > 0 && measurementStep < 3 && (
                    <div style={{ ...styles.guidedContextTooltip, left: tooltipPos.x, top: tooltipPos.y }}>
                        <span style={styles.pulseRadarDot}></span>
                        {measurementStep === 1 ? "Click to set Node A (Start)" : "Click to lock Node B (Endpoint)"}
                    </div>
                )}
            </div>

            {/* 🏠 AMBIENT BOTTOM CAPTION UI */}
            {showDescription && activeRoom && !isMeasurementModeActive && (
                <div style={styles.ambientDescriptionCard}>
                    <h2 style={styles.ambientTitle}>{activeRoom.title}</h2>
                    <p style={styles.ambientText}>{activeRoom.description}</p>
                </div>
            )}

            {/* 📐 FLOATING VECTOR RESULT PANEL */}
            {isMeasurementModeActive && measurementStep === 4 && activeMeasurement && (
                <div style={styles.measurementCardAnimation}>
                    <div style={styles.badgeLabel}>
                        <span style={styles.pulseBlueTrackingDot}></span> VECTOR CALC COMPLETE
                    </div>
                    <h3 style={styles.measurementValue}>
                        {activeMeasurement.toFixed(2)} <span style={styles.unitText}>meters</span>
                    </h3>
                    <div style={styles.imperialValue}>
                        Approximated Scale: {((activeMeasurement) * 3.28084).toFixed(1)} feet
                    </div>
                    <hr style={styles.panelDividerLine} />
                    <p style={styles.subTextSpecsLabel}>
                        Cross-compiled successfully over 1.5m spatial elevation height grids. Click 'Reset Selection' to drop vector traces.
                    </p>
                </div>
            )}

            {/* 🛠️ ACCENT TRIGGER PIN */}
            <button 
                onClick={() => setControlsVisible(!controlsVisible)} 
                style={styles.triggerAccessButton}
            >
                ⚙️
            </button>

            {/* 🎛️ SIDEBAR MANAGEMENT CONTROL CONTAINER */}
            <div style={{
                ...styles.premiumControlMatrix,
                transform: controlsVisible ? 'translateX(0)' : 'translateX(-380px)', 
                opacity: controlsVisible ? 1 : 0
            }}>
                <h4 style={styles.panelHeaderTitle}>TOUR WORKSPACE CONTROLS</h4>
                <hr style={styles.panelDividerLine} />
                
                <div style={styles.matrixGridVertical}>
                    <button 
                        onClick={() => setIsMeasurementModeActive(!isMeasurementModeActive)} 
                        style={{
                            ...styles.drawerPrimaryActionBtn,
                            backgroundColor: isMeasurementModeActive ? 'rgba(239, 68, 68, 0.15)' : 'transparent',
                            borderColor: isMeasurementModeActive ? '#ef4444' : 'rgba(59, 130, 246, 0.4)',
                            color: isMeasurementModeActive ? '#ef4444' : '#fff'
                        }}
                    >
                        {isMeasurementModeActive ? "❌ Exit Calc Toolkit" : "📏 Spatial Calc Toolkit"}
                    </button>

                    <div style={{ display: 'flex', gap: '8px', width: '100%' }}>
                        <button 
                            onClick={() => setViewZoomScale(prev => Math.min(3.5, prev + 0.25))} 
                            style={{ ...styles.drawerStandardActionBtn, width: '50%', textAlign: 'center', background: 'rgba(255,255,255,0.05)' }}
                        >
                            🔍➕ Zoom In
                        </button>
                        <button 
                            onClick={() => setViewZoomScale(prev => Math.max(1.0, prev - 0.25))} 
                            style={{ ...styles.drawerStandardActionBtn, width: '50%', textAlign: 'center', background: 'rgba(255,255,255,0.05)' }}
                        >
                            🔍➖ Zoom Out
                        </button>
                    </div>

                    {isMeasurementModeActive && (
                        <div style={styles.workflowSubContainerSubDeck}>
                            <div style={styles.wizardBroadcastBanner}>
                                {measurementStep === 1 && "💡 Step 1: Drop your initial structural node baseline point on the canvas frame view floor."}
                                {measurementStep === 2 && "💡 Step 2: Slide path line vector projection and drop your endpoint target locator click node."}
                                {measurementStep === 3 && "⚡ Step 3: Vectors linked inside staging cache memory layers. Press execution key below to run matrix computations."}
                            </div>

                            {measurementStep === 3 && (
                                <button onClick={triggerCalculationBake} style={styles.workflowCalculateSuccessBtn}>
                                    ⚡ Compute Path Vector Length
                                </button>
                            )}
                            
                            <button onClick={triggerClearFlush} style={styles.workflowResetFlushBtn}>
                                🔄 Reset Selection Trace
                            </button>
                        </div>
                    )}

                    {!isMeasurementModeActive && (
                        <>
                            <button 
                                onClick={handleCenter} 
                                style={styles.drawerStandardActionBtn}
                            >
                                🎯 Reset Center View
                            </button>
                            <button onClick={handleNextRoom} style={styles.drawerStandardActionBtn}>⏭️ Teleport Next Room</button>
                            <button onClick={() => setShowDescription(!showDescription)} style={styles.drawerStandardActionBtn}>
                                {showDescription ? "📖 Toggle Off Description" : "📕 Toggle On Description"}
                            </button>
                        </>
                    )}
                    
                    <button onClick={() => window.location.href = '/'} style={styles.drawerTerminationActionBtn}>
                        🚪 Disconnect Tour Session
                    </button>
                </div>
            </div>

            {/* FINISH NOTIFIER OVERLAY CONTAINER */}
            {showFinishModal && (
                <div style={styles.modalOverlay}>
                    <div style={styles.modalContent}>
                        <h2 style={{ marginBottom: '10px', fontWeight: '800' }}>🌟 Project Explored</h2>
                        <p style={{ marginBottom: '24px', color: '#94a3b8', fontSize: '0.95rem' }}>All active listing sections calculated.</p>
                        <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                            <button onClick={handleRestart} style={styles.modalPrimaryBtn}>🔄 Restart Sequence</button>
                            <button onClick={() => window.location.href = "/"} style={styles.modalSecondaryBtn}>🚪 Exit Hub</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

// --- 🎨 SYSTEM LAYOUT STYLES PROFILE SHEET ---
// --- 🎨 LOCKED FULLSCREEN WIDESCREEN STYLES ---
const styles = {
    fullScreenContainer: { 
        position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: '#020617', overflow: 'hidden', fontFamily: 'system-ui, -apple-system, sans-serif' 
    },
    viewport: { 
        position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', zIndex: 1, overflow: 'hidden' 
    },
    dimOverlayShield: { 
        position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: '#020617', zIndex: 1, transition: 'opacity 0.3s ease, visibility 0.3s' 
    },
    hotspotOverlay: { 
        position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', zIndex: 2, pointerEvents: 'none' 
    },
    guidedContextTooltip: { 
        position: 'absolute', background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(8px)', border: '1px solid #3b82f6', borderRadius: '20px', padding: '8px 16px', color: '#fff', fontSize: '0.8rem', fontWeight: '700', pointerEvents: 'none', display: 'flex', alignItems: 'center', gap: '8px', zIndex: 50, boxShadow: '0 8px 24px rgba(0,0,0,0.4)', whiteSpace: 'nowrap' 
    },
    pulseRadarDot: { width: '8px', height: '8px', backgroundColor: '#ef4444', borderRadius: '50%', display: 'inline-block', boxShadow: '0 0 8px #ef4444' },
    pulseBlueTrackingDot: { width: '8px', height: '8px', backgroundColor: '#3b82f6', borderRadius: '50%', display: 'inline-block', boxShadow: '0 0 8px #3b82f6' },
    triggerAccessButton: { position: 'absolute', top: '24px', left: '24px', width: '56px', height: '56px', borderRadius: '50%', border: '1px solid rgba(255,255,255,0.2)', color: '#fff', fontSize: '1.4rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 12px 32px rgba(0,0,0,0.5)', zIndex: 2100, backdropFilter: 'blur(12px)', transition: 'transform 0.4s cubic-bezier(0.16, 1, 0.3, 1), background-color 0.2s ease', padding: 0 },
    
    // 🎛️ FIXED PREMIUM DRAWER (Locked to the side for clean presentation on monitors)
    premiumControlMatrix: { 
        position: 'absolute', top: '100px', left: '24px', width: '320px', background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(24px)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '20px', padding: '24px', boxShadow: '0 32px 64px rgba(0,0,0,0.6)', zIndex: 2050, transition: 'transform 0.4s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.3s ease', boxSizing: 'border-box' 
    },
    
    panelHeaderTitle: { margin: 0, fontSize: '0.85rem', fontWeight: '800', color: '#94a3b8', letterSpacing: '1.5px' },
    panelDividerLine: { border: 'none', borderTop: '1px solid rgba(255,255,255,0.08)', margin: '16px 0' },
    matrixGridVertical: { display: 'flex', flexDirection: 'column', gap: '10px' },
    drawerStandardActionBtn: { width: '100%', padding: '14px 18px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '12px', color: '#e2e8f0', fontWeight: '600', fontSize: '0.9rem', textAlign: 'left', cursor: 'pointer', transition: 'background 0.2s ease', boxSizing: 'border-box' },
    drawerPrimaryActionBtn: { width: '100%', padding: '14px 18px', border: '1px solid #3b82f6', borderRadius: '12px', color: '#fff', fontWeight: '700', fontSize: '0.9rem', textAlign: 'left', cursor: 'pointer', transition: 'all 0.2s ease', boxSizing: 'border-box' },
    drawerTerminationActionBtn: { width: '100%', padding: '14px 18px', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.25)', borderRadius: '12px', color: '#ef4444', fontWeight: '700', fontSize: '0.9rem', textAlign: 'left', cursor: 'pointer', marginTop: '10px', boxSizing: 'border-box' },
    workflowSubContainerSubDeck: { display: 'flex', flexDirection: 'column', gap: '10px', padding: '4px 0 4px 12px', borderLeft: '2px solid #3b82f6' },
    wizardBroadcastBanner: { background: 'rgba(255,255,255,0.04)', borderRadius: '8px', padding: '12px', color: '#94a3b8', fontSize: '0.78rem', lineHeight: '1.4', fontWeight: '500', border: '1px solid rgba(255,255,255,0.06)' },
    workflowCalculateSuccessBtn: { padding: '12px 14px', background: '#22c55e', border: 'none', borderRadius: '8px', color: '#fff', fontWeight: '700', fontSize: '0.85rem', cursor: 'pointer', boxShadow: '0 4px 12px rgba(34,197,94,0.3)', width: '100%', textAlign: 'center' },
    workflowResetFlushBtn: { padding: '12px 14px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', color: '#94a3b8', fontWeight: '600', fontSize: '0.85rem', cursor: 'pointer', width: '100%', textAlign: 'center' },
    
    // 🏠 ROOM DESCRIPTION CARD (Centering calculation pad anchor)
    ambientDescriptionCard: { 
        position: 'absolute', bottom: '32px', left: '50%', transform: 'translateX(-50%)', width: '100%', maxWidth: '560px', borderRadius: '20px', padding: '24px 40px', color: '#fff', textAlign: 'center', zIndex: 100, pointerEvents: 'none', transition: 'all 0.5s cubic-bezier(0.16, 1, 0.3, 1)', background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(16px)', border: '1px solid rgba(255,255,255,0.1)', boxSizing: 'border-box' 
    },
    
    ambientTitle: { margin: '0 0 6px 0', color: '#fff', fontSize: '1.45rem', fontWeight: '800', letterSpacing: '-0.5px' },
    ambientText: { margin: 0, opacity: 0.75, fontSize: '0.92rem', lineHeight: '1.5', color: '#cbd5e1' },
    measurementCardAnimation: { position: 'absolute', top: '24px', right: '24px', width: '280px', background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(24px)', border: '1px solid rgba(59, 130, 246, 0.5)', borderRadius: '16px', padding: '24px', color: '#fff', boxShadow: '0 24px 50px rgba(0, 0, 0, 0.6), 0 0 30px rgba(59, 130, 246, 0.2)', zIndex: 1200, boxSizing: 'border-box' },
    badgeLabel: { display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.72rem', fontWeight: '800', color: '#3b82f6', letterSpacing: '1px', marginBottom: '10px' },
    measurementValue: { margin: '0 0 2px 0', fontSize: '2.2rem', fontWeight: '800', color: '#fff' },
    unitText: { fontSize: '1.2rem', fontWeight: '400', color: '#94a3b8' },
    imperialValue: { fontSize: '0.92rem', color: '#94a3b8', fontWeight: '500', marginBottom: '4px' },
    subTextSpecsLabel: { margin: 0, fontSize: '0.72rem', opacity: 0.6, lineHeight: '1.4' },
    cleanPill: { background: 'rgba(15, 23, 42, 0.8)', backdropFilter: 'blur(8px)', color: '#fff', padding: '10px 20px', borderRadius: '30px', fontSize: '0.88rem', fontWeight: '700', border: '1px solid rgba(255,255,255,0.15)', boxShadow: '0 8px 24px rgba(0,0,0,0.3)' },
    modalOverlay: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(2, 6, 23, 0.85)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 2000, backdropFilter: 'blur(8px)' },
    modalContent: { background: '#0f172a', padding: '40px 32px', borderRadius: '24px', border: '1px solid rgba(255,255,255,0.08)', textAlign: 'center', color: '#fff', width: '90%', maxWidth: '380px', boxShadow: '0 32px 64px rgba(0,0,0,0.6)', boxSizing: 'border-box' },
    modalPrimaryBtn: { padding: '14px 24px', backgroundColor: '#3b82f6', color: '#fff', border: 'none', borderRadius: '12px', cursor: 'pointer', fontWeight: '700', fontSize: '0.9rem' },
    modalSecondaryBtn: { padding: '14px 24px', backgroundColor: 'transparent', color: '#f87171', border: '1px solid rgba(248,113,113,0.3)', borderRadius: '12px', cursor: 'pointer', fontWeight: '700', fontSize: '0.9rem' },
    loading: { color: '#94a3b8', textAlign: 'center', marginTop: '22%', fontSize: '1.1rem', fontWeight: '600' }
};

export default ThreeSixtyViewer;