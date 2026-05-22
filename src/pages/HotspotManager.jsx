import React, { useState } from 'react';
import axios from 'axios';

const HotspotManager = ({ currentProjectId, currentRoomId, rooms, onSave }) => {
  const [isPlacing, setIsPlacing] = useState(false);
  const [tempCoords, setTempCoords] = useState(null);
  const [formData, setFormData] = useState({ title: '', image: null });

  const startPlacement = () => {
    setIsPlacing(true);
    alert("Click anywhere on the 360 view to set the hotspot position.");
  };

  const handleCaptureClick = (e) => {
    if (!isPlacing) return;

    // Calculate percentage coordinates (0 to 100)
    const rect = e.target.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;

    setTempCoords({ x, y });
    setIsPlacing(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const rect = e.target.getBoundingClientRect();
    const xPercent = ((e.clientX - rect.left) / rect.width) * 100;
    const yPercent = ((e.clientY - rect.top) / rect.height) * 100;
    // 1. Convert % to Degrees
    // x: 0% is -180, 50% is 0, 100% is +180
    const yaw = (xPercent / 100) * 360 - 180;
    
    // y: 0% is +90 (top), 50% is 0 (middle), 100% is -90 (bottom)
    const pitch = 90 - (yPercent / 100) * 180;
    if (!tempCoords) {
      alert("Please select a position on the 360 view first!");
      return;
    }

    const payload = {
      title: formData.title,
      target_image_path: formData.targetImage, // Selected from the dropdown
      x: yaw,
      y: pitch
    };

    try {
      await axios.post(`http://127.0.0.1:8000/api/projects/${currentProjectId}/rooms/${currentRoomId}/hotspot`, payload);
      setTempCoords(null);
      onSave();
    } catch (err) {
      alert("Error saving hotspot");
    }
  };

  return (
    <div style={styles.managerContainer}>
      {!tempCoords ? (
        <button onClick={() => setIsPlacing(true)} style={styles.actionButton}>
          {isPlacing ? "📍 Click on Image..." : "➕ Add Hotspot"}
        </button>
      ) : (
        <div style={styles.formCard}>
          <h3>Link to Existing Image</h3>
          <input 
            type="text" placeholder="Hotspot Title" 
            onChange={e => setFormData({...formData, title: e.target.value})} 
          />
          
          {/* --- THE SELECT DROPDOWN --- */}
          <select 
            onChange={e => setFormData({...formData, targetImage: e.target.value})}
            style={styles.select}
          >
            <option value="">-- Select Destination Image --</option>
            {rooms.map(room => (
              <option key={room.id} value={room.image_path}>
                {room.title}
              </option>
            ))}
          </select>

          <div style={{display: 'flex', gap: '10px', marginTop: '10px'}}>
            <button onClick={handleSubmit} style={styles.saveBtn}>Save</button>
            <button onClick={() => setTempCoords(null)}>Cancel</button>
          </div>
        </div>
      )}
      {isPlacing && <div onClick={handleCaptureClick} style={styles.captureOverlay} />}
    </div>
  );
};

const styles = {
  managerContainer: { position: 'absolute', top: '20px', left: '20px', zIndex: 1000 },
  captureOverlay: {
    position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh',
    cursor: 'crosshair', zIndex: 999
  },
  formCard: {
    background: 'white', padding: '20px', borderRadius: '10px', color: 'black', boxShadow: '0 5px 15px rgba(0,0,0,0.3)'
  },
  actionButton: { padding: '12px 20px', borderRadius: '8px', cursor: 'pointer', background: '#3b82f6', color: 'white', border: 'none' }
};

export default HotspotManager;