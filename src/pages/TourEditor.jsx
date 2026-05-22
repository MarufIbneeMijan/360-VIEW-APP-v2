import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import AddRoomComponent from './AddRoomComponent';
import axios from 'axios';

// Assuming you might have a separate SuccessModal component, 
// if not, I've added a simple fallback inside.
const SuccessModal = ({ message, onClose }) => (
    <div style={modalStyles.overlay}>
        <div style={modalStyles.card}>
            <p>{message}</p>
            <button onClick={onClose} style={modalStyles.saveBtn}>OK</button>
        </div>
    </div>
);

export default function TourEditor({ API_BASE }) {
    const { id } = useParams();
    const navigate = useNavigate();
    const [project, setProject] = useState(null);
    const [activeRoomIdx, setActiveRoomIdx] = useState(0);
    const [editingRoom, setEditingRoom] = useState(null);
    const [showModal, setShowModal] = useState(false);
    const [isPlacingHotspot, setIsPlacingHotspot] = useState(false);
    const [tempCoords, setTempCoords] = useState(null);
    const [targetRoomId, setTargetRoomId] = useState("");
    const [showSuccess, setShowSuccess] = useState(false);
    const [successMsg, setSuccessMsg] = useState("");
    const [isExporting, setIsExporting] = useState(false);
    const [camera, setCamera] = useState({ yaw: 0, pitch: 0 });
    const [isBuildingExe, setIsBuildingExe] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const fetchLatestManifest = async () => {
        if (!id || id === "undefined") return;
        try {
            const response = await axios.get(`${API_BASE}/projects/${id}`);
            setProject(response.data);
            console.log("✅ Manifest Refreshed:", response.data);
        } catch (err) {
            console.error("❌ Error fetching manifest:", err);
        }
    };

const handleExportVideo = async () => {
    setIsExporting(true);
    setSuccessMsg("📽️ Recording 360 tour... please wait.");
    setShowSuccess(true);

    try {
        const response = await axios.post(`${API_BASE}/engine/export_video/${id}`);

        if (response.data.status === "success") {
            // 🚨 THE FIX: Extract the filename string from the currentRoom object
            // Use currentRoom.image_path (e.g., "rooms/room_extra_123.jpg")
            const roomFileName = currentRoom.image_path.split('/').pop(); 

            await axios.post(`${API_BASE}/projects/${id}/inject-360-metadata`, {
                project_id: id,
                filename: roomFileName // 👈 Pass the string, not the object
            });
            
            setSuccessMsg("✅ Meta-Ready Video Exported! Check your project folder.");
        }
    } catch (err) {
        console.error("❌ Export failed:", err);
    } finally {
        setIsExporting(false);
    }
};
const handleExportFullTour = async () => {
    setIsExporting(true);
    // This filename must match what your engine saves (usually "full_meta_tour.mp4")
    const fileName = "full_meta_tour.mp4"; 

    try {
        // 1. Trigger the GPU Render
        await axios.post(`${API_BASE}/engine/export_full_tour/${id}`);
        
        setSuccessMsg("📽️ GPU is rendering all rooms... please wait.");
        
        // 2. Wait for the ASUS TUF to finish encoding
        await new Promise(r => setTimeout(r, 10000)); 

        // 3. 🚨 THE FIX: Add project_id to the body to stop the 422 error
        
    } catch (e) { 
        console.error("❌ Export Error:", e.response?.data || e.message);
        alert("Metadata injection failed. Check console for details.");
    } finally { 
        setIsExporting(false); 
    }
};
const handleMetaExport = async () => {
        setIsExporting(true);
        try {
            const response = await fetch(`${API_BASE}/engine/export_meta_pro/${id}`, {
                method: 'POST',
            });
            const data = await response.json();
            if (data.status === "success") {
                alert("🚀 4K Meta Assets are being generated on your ASUS TUF!");
            }
        } catch (error) {
            console.error("Export failed:", error);
        } finally {
            setIsExporting(false);
        }
    };

const handleDownloadVideo = async (projectId) => {
    try {
        // 1. Request the file from your new backend route
        const response = await axios({
            url: `${API_BASE}/projects/${projectId}/download-ad`,
            method: 'GET',
            responseType: 'blob', // 🚨 CRITICAL: Tells axios to handle binary data
        });

        // 2. Create a URL for the binary data (Blob)
        const url = window.URL.createObjectURL(new Blob([response.data]));
        
        // 3. Create a hidden 'a' tag to trigger the download
        const link = document.createElement('a');
        link.href = url;
        
        // 4. Set the filename (Facebook likes .mp4)
        link.setAttribute('download', `Tour_${projectId}_360_Ad.mp4`);
        
        // 5. Append, click, and cleanup
        document.body.appendChild(link);
        link.click();
        link.parentNode.removeChild(link);
        window.URL.revokeObjectURL(url);
        
    } catch (error) {
        console.error("Download failed:", error);
        alert("Could not download video. Make sure the export is finished.");
    }
};


const handleExportExe = async () => {
    const tourName = prompt("Enter a name for this Standalone App:", project.name);
    if (!tourName) return;

    setIsBuildingExe(true);
    setSuccessMsg("🔨 Compiling standalone EXE on your ASUS TUF... this take ~60 seconds.");
    setShowSuccess(true);

    try {
        const response = await axios.post(`${API_BASE}/export-tour-exe`, {
            tourId: id,
            tourName: tourName,
            tourData: project // Sending the full manifest (rooms, hotspots, etc.)
        });

        if (response.data.status === "success") {
            setSuccessMsg(`✅ Success! ${tourName}.exe is ready in your 'exports' folder.`);
            setShowSuccess(true);
        }
    } catch (err) {
        console.error("❌ EXE Build failed:", err.response?.data || err.message);
        alert("Build failed. Check if PyInstaller is installed on your system.");
    } finally {
        setIsBuildingExe(false);
    }
};

// console.log(targetRoomId)

 const handleSaveHotspot = async () => {
    if (!tempCoords || !targetRoomId) return alert("Select a destination room!");
    
    setIsSaving(true); // Lock the UI to prevent double-clicks

    const selectedRoom = rooms.find(r => r.id === parseInt(targetRoomId));
    const payload = {
        title: selectedRoom ? selectedRoom.title : "Next Room",
        target_room_id: parseInt(targetRoomId),
        // X % (0-100) -> Yaw (-180 to 180)
        yaw: (tempCoords.x / 100) * 360 - 180,
        // Y % (0-100) -> Pitch (90 to -90) 
        // Note: 0% is Top (90 deg), 100% is Bottom (-90 deg)
        pitch: 90 - (tempCoords.y / 100) * 180 
    };

    try {
        const res = await axios.post(`${API_BASE}/projects/${id}/rooms/${currentRoom.id}/hotspot`, payload);

        // 🚨 CHECK THE RESPONSE STATUS
        if (res.data.status === "success") {
            // Wait 600ms for Windows to release the file lock before fetching
            setTimeout(async () => {
                await fetchLatestManifest();
                setTempCoords(null);
                setTargetRoomId("");
                setIsSaving(false);
                setSuccessMsg("✅ Hotspot Saved Successfully!");
                setShowSuccess(true);
            }, 600);
        } else {
            throw new Error("Server did not return success status");
        }
    } catch (err) {
        console.error("Save failed:", err.response?.data || err.message);
        setIsSaving(false);
        // Only show alert if it truly failed
        alert("❌ Error: Could not verify save with server.");
    }
};

useEffect(() => {
    // Sync hotspots with the GPU engine's movement every 100ms
    const syncInterval = setInterval(async () => {
        try {
            const res = await axios.get(`${API_BASE}/engine/camera_state`);
            if (res.data.yaw !== undefined) {
                setCamera({ yaw: res.data.yaw, pitch: res.data.pitch });
            }
        } catch (err) {
            // Engine might be off, that's okay
        }
    }, 100);
    return () => clearInterval(syncInterval);
}, [project, isPlacingHotspot]);



    useEffect(() => {
        if (id) fetchLatestManifest();
    }, [id]);

    if (!project) {
        return (
            <div style={styles.loadingContainer}>
                <div className="spinner"></div>
                <p style={styles.loadingText}>Loading Tour Data...</p>
            </div>
        );
    }

    const rooms = project?.sections?.[0]?.rooms || [];
    const currentRoom = rooms[activeRoomIdx] || null;

    // 🚨 Guard: Prevent 'undefined' in the URL
    const getImageUrl = (path) => {
    if (!path) return "";
    const serverRoot = API_BASE.replace('/api', ''); 
    return `${serverRoot}/static/${path}`;
};
    const saveProjectToServer = async (updatedData) => {
        const formData = new FormData();
        formData.append("name", updatedData.name);
        formData.append("author", updatedData.author);
        formData.append("titles", JSON.stringify(updatedData.sections[0].rooms.map(r => r.title)));
        formData.append("descriptions", JSON.stringify(updatedData.sections[0].rooms.map(r => r.description)));

        try {
            await fetch(`${API_BASE}/projects/${id}/update`, {
                method: "POST",
                body: formData
            });
            setProject(updatedData);
        } catch (err) {
            console.error("Update failed", err);
        }
    };

    const handleDeleteRoom = async (index) => {
    const roomToDelete = rooms[index];
    if (!roomToDelete) return;

    if (!window.confirm(`Delete "${roomToDelete.title}"? This cannot be undone.`)) return;

    try {
        // 1. Tell the backend to delete the room and the photo
        // ✅ CORRECT: Uses the unique ID from your JSON
        await axios.delete(`${API_BASE}/projects/${id}/rooms/${roomToDelete.id}`);

        // 2. Update the local React state immediately so the sidebar refreshes
        fetchLatestManifest();

        // 3. Prevent "Undefined" error if we just deleted the room we were looking at
        
        console.log("✅ Manifest and Storage updated successfully.");
    } catch (err) {
        console.error("❌ Delete failed:", err);
        alert("Could not delete room. Check if the backend is running.");
    }
};

    const handleUpdateMeta = async (e) => {
        e.preventDefault();
        if (!editingRoom) return;

        const updatedRooms = [...rooms];
        updatedRooms[editingRoom.index] = {
            ...updatedRooms[editingRoom.index],
            title: editingRoom.title,
            description: editingRoom.description
        };

        const updatedProject = { ...project };
        updatedProject.sections[0].rooms = updatedRooms;
        await saveProjectToServer(updatedProject);
        setShowModal(false);
    };

    const handleImageClick = (e) => {
        if (!isPlacingHotspot) return;
        const rect = e.target.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * 100;
        const y = ((e.clientY - rect.top) / rect.height) * 100;
        setTempCoords({ x, y });
        setIsPlacingHotspot(false);
    };

const renderEditorHotspots = () => {
    if (!currentRoom || !currentRoom.hotspots) return null;

    return currentRoom.hotspots.map((hs, idx) => {
        // 🚨 THE 2D CONVERSION MATH
        
        // 1. Convert Yaw (-180 to 180) to X percentage (0 to 100)
        // Formula: ((yaw + 180) / 360) * 100
        const xPos = ((hs.yaw + 180) / 360) * 100;

        // 2. Convert Pitch (90 to -90) to Y percentage (0 to 100)
        // Formula: ((90 - pitch) / 180) * 100
        const yPos = ((90 - hs.pitch) / 180) * 100;

        return (
            <div key={idx} style={{
                ...styles.editorHotspot,
                left: `${xPos}%`,
                top: `${yPos}%`,
                position: 'absolute',
                transform: 'translate(-50%, -50%)',
                zIndex: 100,
                pointerEvents: 'auto'
            }}>
                <div style={styles.editorPin}>
                    <div style={styles.pinCenter}></div>
                </div>
                <div style={styles.editorHsBadge}>
                    <span>{hs.title || "Link"}</span>
                    <button 
                        onClick={(e) => {
                            e.stopPropagation(); 
                            handleDeleteHotspot(idx);
                        }} 
                        style={styles.miniDeleteBtn}
                    >×</button>
                </div>
            </div>
        );
    });
};
    const handleDeleteHotspot = async (hotspotIndex) => {
    if (!window.confirm("Delete this hotspot?")) return;
        setIsSaving(true);
    try {
        // 🚨 FIX 1: Explicitly build the URL to avoid .replace errors
        const deleteUrl = `${API_BASE}/projects/${id}/rooms/${currentRoom.id}/hotspots/delete`;
        
        const response = await axios.post(deleteUrl, {
            index: hotspotIndex
        });

        // 🚨 FIX 2: Check for the specific success status from Python
        if (response.data.status === "success") {
            // Wait 600ms for Windows to release the file lock before fetching
            setTimeout(async () => {
                await fetchLatestManifest();
               
                setIsSaving(false);
                setSuccessMsg("✅ Hotspot Deleted Successfully!");
                setShowSuccess(true);
            }, 600);
        } else {
            throw new Error("Server did not return success status");
        }
    } catch (err) {
        console.error("❌ Delete error details:", err.response?.data || err.message);
        // Only alert if the data was NOT actually deleted
        alert("Deletion failed on the server. Check your console.");
    }
};

    return (
        <div style={styles.container}>
            <nav style={styles.nav}>
                <button onClick={() => navigate(`/dashboard/${id}`)} style={styles.backBtn}>← Exit Editor</button>
                <h3 style={styles.title}>{project.name} <span style={styles.badge}>Editor Mode</span></h3>
            </nav>

            <div style={styles.mainLayout}>
              {currentRoom && currentRoom.image_path ? (
        <div style={styles.imageWrapper}>
                <img 
                    src={getImageUrl(currentRoom.image_path)} // 🚨 MUST be the static static 2D image
                    alt={currentRoom.title}
                    style={styles.mainImage}
                    onClick={handleImageClick}
                />
                <div style={styles.hotspotLayer}>
                    {renderEditorHotspots()}
                </div>
            </div>
    ) : (
        <p style={styles.placeholder}>Select a room to begin editing</p>
    )}

                <aside style={styles.sidebar}>
                    <h4 style={styles.sideTitle}>Project Rooms</h4>
                    <div style={styles.roomList}>
                        {rooms.map((room, idx) => (
                            <div key={room.id || idx} style={styles.roomItemContainer}>
                                <div
                                    onClick={() => setActiveRoomIdx(idx)}
                                    style={{
                                        ...styles.roomItem,
                                        borderLeft: activeRoomIdx === idx ? '4px solid #d63031' : '4px solid transparent',
                                        backgroundColor: activeRoomIdx === idx ? '#fff' : '#f9f9f9'
                                    }}
                                >
                                    <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                        {room.title}
                                    </span>
                                </div>
                                <div style={styles.actionGroup}>
                                    <button onClick={() => { setEditingRoom({ ...room, index: idx }); setShowModal(true); }} style={styles.editIconBtn}>✏️</button>
                                    <button onClick={() => handleDeleteRoom(idx)} style={styles.deleteIconBtn}>🗑️</button>
                                </div>
                            </div>
                        ))}
                    </div>
                    <div style={styles.hotspotSection}>
    <h4 style={styles.sideTitle}>Marketing Exports</h4>
    <button 
                onClick={handleMetaExport}
                disabled={isExporting}
                style={{
                ...styles.actionBtn, 
                backgroundColor: isExporting ? '#95a5a6' : '#8e44ad', // Purple for Full Tour
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '10px'
        }}
                className={`w-full py-2 px-4 rounded font-bold ${
                    isExporting ? 'bg-gray-600' : 'bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700'
                }`}
            >
                {isExporting ? "⏳ Processing 4K..." : "💎 Export Pro Meta 360"}
            </button>
    <button 
        onClick={handleExportFullTour} 
        disabled={isExporting}
        style={{
            ...styles.actionBtn, 
            backgroundColor: isExporting ? '#95a5a6' : '#8e44ad', // Purple for Full Tour
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '10px'
        }}
    >
        {isExporting ? "⌛ Recording All..." : "🎞️ Export Full 360 Tour"}
    </button>

    <button 
        onClick={handleExportExe}
        disabled={isBuildingExe || isExporting}
        style={{
            ...styles.actionBtn, 
            backgroundColor: isBuildingExe ? '#95a5a6' : '#3f51b5', // Indigo for EXE
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '10px'
        }}
    >
        {isBuildingExe ? "⚙️ Compiling EXE..." : "💻 Export Standalone (.exe)"}
    </button>
    <button 
    onClick={() => handleDownloadVideo(id)}
    disabled={isExporting} // Don't let them click if it's not ready
    style={{
        padding: '12px 20px',
        backgroundColor: isExporting ? '#95a5a6' : '#3498db',
        color: 'white',
        border: 'none',
        borderRadius: '8px',
        cursor: isExporting ? 'not-allowed' : 'pointer',
        display: 'flex',
        alignItems: 'center',
        gap: '8px'
    }}
>
    {isExporting ? "⏳ Processing..." : "💾 Download Meta-Ready Ad"}
</button>
</div>

                    <div style={styles.hotspotSection}>
                        <h4 style={styles.sideTitle}>Hotspot Tools</h4>
                        {!tempCoords ? (
                            <button
                                onClick={() => setIsPlacingHotspot(!isPlacingHotspot)}
                                style={{ ...styles.actionBtn, backgroundColor: isPlacingHotspot ? '#fed330' : '#d63031' }}
                            >
                                {isPlacingHotspot ? "📍 Click on Image..." : "🎯 Add New Hotspot"}
                            </button>
                        ) : (
                            <div style={styles.confirmBox}>
                                <p style={{ fontSize: '0.8rem', margin: '0 0 10px 0' }}>Link this spot to:</p>
                                <select
                                    value={targetRoomId}
                                  
                                    onChange={(e) => 
                                    {   
                                        setTargetRoomId(e.target.value)
                                    
                                    }
                                       
                                        
                                    }
                                    style={styles.select}
                                >
                                    <option value="">-- Select Room --</option>
                                    {rooms.filter(r => r.id !== currentRoom.id).map(r => (
                                        <option key={r.id} value={r.id} >{r.title}</option>

                                    
                                        
                                    ))}
                                </select>
                                <div style={{ display: 'flex', gap: '5px', marginTop: '10px' }}>
                                    <button onClick={handleSaveHotspot} style={styles.confirmBtn}>Save</button>
                                    <button onClick={() => {setTempCoords(null); setTargetRoomId("");}} style={styles.cancelBtn}>Cancel</button>
                                </div>
                            </div>
                        )}
                    </div>

                    <AddRoomComponent projectId={id} onUploadSuccess={fetchLatestManifest} />
                </aside>
            </div>
            {showSuccess && <SuccessModal message={successMsg} onClose={() => setShowSuccess(false)} />}
            {showModal && editingRoom && (
                <div style={modalStyles.overlay}>
                    <div style={modalStyles.card}>
                        <h2 style={{ color: '#d63031', marginTop: 0 }}>Update Room Details</h2>
                        <form onSubmit={handleUpdateMeta} style={modalStyles.form}>
                            <label style={{ fontSize: '0.8rem', fontWeight: 'bold' }}>Room Title</label>
                            <input
                                style={modalStyles.input}
                                value={editingRoom.title || ""}
                                onChange={(e) => setEditingRoom({ ...editingRoom, title: e.target.value })}
                                required
                            />
                            <label style={{ fontSize: '0.8rem', fontWeight: 'bold' }}>Description</label>
                            <textarea
                                style={modalStyles.textarea}
                                value={editingRoom.description || ""}
                                onChange={(e) => setEditingRoom({ ...editingRoom, description: e.target.value })}
                            />
                            <div style={modalStyles.btnGroup}>
                                <button type="submit" style={modalStyles.saveBtn}>Save Changes</button>
                                <button type="button" onClick={() => setShowModal(false)} style={modalStyles.cancelBtn}>Cancel</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            {isSaving && (
    <div style={modalStyles.overlay}>
        <div style={styles.loadingText}>🔒 Finalizing changes on disk...</div>
    </div>
)}
        </div>
    );
}

const styles = {
    // 1. Root Layout
    container: { 
        height: '100vh', 
        display: 'flex', 
        flexDirection: 'column', 
        backgroundColor: '#f8f9fa',
        overflow: 'hidden' 
    },
    nav: { 
        height: '60px', 
        backgroundColor: '#fff', 
        borderBottom: '1px solid #e0e0e0', 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'space-between', 
        padding: '0 24px',
        boxShadow: '0 2px 4px rgba(0,0,0,0.02)'
    },
    mainLayout: { 
        flex: 1, 
        display: 'flex', 
        flexDirection: 'row', 
        overflow: 'hidden' 
    },

    // 2. The Viewport (Image Area)
    viewport: { 
        flex: 1, 
        position: 'relative', 
        backgroundColor: '#1a1a1a', // Dark background makes the blue room pop
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center', 
        overflow: 'hidden' 
    },
    imageWrapper: {
        position: 'relative',
        display: 'inline-block', // 🚨 Crucial: Maps 0-100% exactly to the photo edges
        maxWidth: '100%',
        maxHeight: '100%',
        boxShadow: '0 10px 30px rgba(0,0,0,0.5)'
    },
    mainImage: { 
        display: 'block',
        maxWidth: '100%', // 🚨 Changed from 100vw to stay inside the flex area
        maxHeight: '100%', 
        objectFit: 'contain',
        cursor: 'crosshair'
    },

    // 3. Hotspot Layering
    hotspotLayer: {
        position: 'absolute',
        top: 0, left: 0,
        width: '100%', height: '100%',
        pointerEvents: 'none', 
        zIndex: 10
    },
    editorHotspot: {
        position: 'absolute',
        transform: 'translate(-50%, -50%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        pointerEvents: 'auto',
        zIndex: 20,
        transition: 'transform 0.2s ease'
    },

    // 4. Sidebar (Fixed)
    sidebar: { 
        width: '320px', 
        minWidth: '320px', 
        backgroundColor: '#fff',
        borderLeft: '1px solid #e0e0e0', 
        display: 'flex', 
        flexDirection: 'column', 
        padding: '24px',
        zIndex: 100,
        overflowY: 'auto'
    },

    // 5. Hotspot Visuals (Yellow Pins)
    editorPin: {
        width: '28px',
        height: '28px',
        borderRadius: '50%',
        border: '3px solid #f1c40f',
        background: 'rgba(241, 196, 15, 0.4)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: '0 0 12px rgba(0,0,0,0.3)',
        cursor: 'pointer'
    },
    pinCenter: {
        width: '8px',
        height: '8px',
        background: '#f1c40f',
        borderRadius: '50%'
    },
    editorHsBadge: {
        marginTop: '8px',
        background: 'rgba(33, 33, 33, 0.9)',
        backdropFilter: 'blur(4px)',
        color: 'white',
        padding: '4px 10px',
        borderRadius: '6px',
        fontSize: '11px',
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        border: '1px solid rgba(255,255,255,0.1)'
    },
    miniDeleteBtn: {
        background: '#ff4757',
        color: 'white',
        border: 'none',
        borderRadius: '4px',
        width: '18px',
        height: '18px',
        fontSize: '12px',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        transition: 'background 0.2s'
    },

    // 6. Sidebar Elements
    roomList: { flex: 1, marginTop: '10px' },
    actionBtn: { 
        width: '100%', 
        padding: '12px', 
        color: '#fff', 
        border: 'none', 
        borderRadius: '8px', 
        cursor: 'pointer', 
        fontWeight: '600', 
        marginBottom: '12px',
        transition: 'opacity 0.2s'
    },
    backBtn: { background: 'none', border: 'none', color: '#d63031', cursor: 'pointer', fontWeight: 'bold' },
    title: { margin: 0, fontSize: '1.2rem', color: '#2d3436' },
    badge: { fontSize: '0.7rem', backgroundColor: '#fff3f3', color: '#d63031', padding: '4px 10px', borderRadius: '12px' }
};

const modalStyles = {
    overlay: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.7)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 2000 },
    card: { backgroundColor: '#fff', padding: '30px', borderRadius: '12px', width: '400px', boxShadow: '0 10px 25px rgba(0,0,0,0.2)' },
    form: { display: 'flex', flexDirection: 'column', gap: '15px', marginTop: '20px' },
    input: { padding: '12px', border: '1px solid #ddd', borderRadius: '6px' },
    textarea: { padding: '12px', border: '1px solid #ddd', borderRadius: '6px', minHeight: '80px' },
    btnGroup: { display: 'flex', gap: '10px', marginTop: '10px' },
    saveBtn: { flex: 1, padding: '12px', backgroundColor: '#d63031', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' },
    cancelBtn: { flex: 1, padding: '12px', backgroundColor: '#eee', color: '#333', border: 'none', borderRadius: '6px', cursor: 'pointer' }
};