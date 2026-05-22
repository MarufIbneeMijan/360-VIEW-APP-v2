import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';

export default function ProjectEditor({ isEdit, API_BASE, onSave }) {
  const { id } = useParams();
  const navigate = useNavigate();
  
  // 1. Updated state to include 'logo'
  const [form, setForm] = useState({ 
    name: '', 
    author: '', 
    description: '', 
    rooms: [],
    logo: null  // 👈 New: Holds the company logo file
  });
  const [isUploading, setIsUploading] = useState(false);
  
  useEffect(() => {
    if (isEdit && id) {
      fetch(`${API_BASE}/projects/list`)
        .then(res => res.json())
        .then(list => {
          const found = list.find(p => p.id === id);
          if (found) setForm({ ...found, logo: null }); // Don't try to fetch binary file into state
        });
    }
  }, [id, isEdit, API_BASE]);

  const addRoom = () => {
    setForm({
      ...form,
      rooms: [...form.rooms, { title: '', description: '', file: null, img_order: form.rooms.length + 1 }]
    });
  };

  const updateRoomData = (index, field, value) => {
    const newRooms = [...form.rooms];
    newRooms[index][field] = value;
    setForm({ ...form, rooms: newRooms });
  };

  const handleFileChange = (index, file) => {
    const newRooms = [...form.rooms];
    newRooms[index].file = file;
    setForm({ ...form, rooms: newRooms });
  };

  const removeRoom = (index) => {
    const newRooms = form.rooms.filter((_, i) => i !== index);
    setForm({ ...form, rooms: newRooms });
  };

  // 2. Submit everything as FormData (Updated for Logo)
  const handleCreateProject = async (e) => {
    e.preventDefault();
    setIsUploading(true);

    const formData = new FormData();
    formData.append("name", form.name);
    formData.append("author", form.author);
    
    // 🚨 NEW: Append the Logo file if it exists
    if (form.logo) {
        formData.append("logo", form.logo);
    }

    const titles = form.rooms.map(r => r.title);
    const descriptions = form.rooms.map(r => r.description);

    formData.append("titles", JSON.stringify(titles));
    formData.append("descriptions", JSON.stringify(descriptions));

    form.rooms.forEach((room) => {
        if (room.file) {
            formData.append("files", room.file);
        }
    });

    try {
        const url = isEdit ? `${API_BASE}/projects/${id}/update` : `${API_BASE}/projects/create`;
        const response = await fetch(url, {
            method: "POST",
            body: formData
        });
        
        const result = await response.json();
        
        if (result.status === "success") {
            navigate(`/tour-editor/${result.project_id || id}`);
        }
    } catch (err) {
        console.error("Save failed:", err);
        alert("Failed to save project.");
    } finally {
        setIsUploading(false);
    }
  };

  return (
    <div style={editStyles.container}>
      <button onClick={() => navigate(-1)} style={editStyles.cancelBtn}>Cancel</button>
      <h2 style={{ margin: '20px 0', color: '#d63031' }}>
        {isEdit ? 'Edit Project' : 'Create New Project'}
      </h2>
      
      <form onSubmit={handleCreateProject} style={editStyles.form}>
        <label style={editStyles.label}>Project Title</label>
        <input 
          style={editStyles.input} 
          value={form.name} 
          onChange={e => setForm({...form, name: e.target.value})} 
          required 
          placeholder="e.g., BRAC University Lab" 
        />
        
        <label style={editStyles.label}>Author</label>
        <input 
          style={editStyles.input} 
          value={form.author} 
          onChange={e => setForm({...form, author: e.target.value})} 
          required 
          placeholder="Your Name" 
        />

        {/* 🚨 NEW: Logo Upload Section */}
        <div style={editStyles.logoSection}>
            <label style={editStyles.label}>Company Logo (PNG recommended for Nadir)</label>
            <input 
                type="file" 
                accept="image/*" 
                onChange={(e) => setForm({...form, logo: e.target.files[0]})}
                style={{ marginTop: '10px' }}
            />
            {isEdit && <p style={{fontSize: '0.7rem', color: '#999'}}>Leave empty to keep current logo</p>}
        </div>

        <div style={editStyles.roomHeader}>
          <h3>Rooms & Photos</h3>
          <button type="button" onClick={addRoom} style={editStyles.addBtn}>+ Add Room</button>
        </div>

        {form.rooms.map((room, index) => (
          <div key={index} style={editStyles.roomCard}>
            <div style={{display: 'flex', justifyContent: 'space-between'}}>
                <label style={editStyles.label}>360 Image for Room #{index + 1}</label>
                <button type="button" onClick={() => removeRoom(index)} style={{color: 'red', border: 'none', background: 'none', cursor: 'pointer'}}>Delete Room</button>
            </div>
            <input 
              type="file" 
              accept="image/*"
              style={{ marginBottom: '15px', marginTop: '10px' }}
              onChange={(e) => handleFileChange(index, e.target.files[0])}
              required={!isEdit}
            />
            
            <input 
              placeholder="Room Title (e.g. Lobby)" 
              style={editStyles.input} 
              value={room.title}
              onChange={(e) => updateRoomData(index, 'title', e.target.value)}
              required
            />
            
            <textarea 
              placeholder="Room Description" 
              style={editStyles.textarea} 
              value={room.description}
              onChange={(e) => updateRoomData(index, 'description', e.target.value)}
            />
          </div>
        ))}

        <button 
          type="submit" 
          style={{...editStyles.saveBtn, opacity: isUploading ? 0.5 : 1}} 
          disabled={isUploading}
        >
          {isUploading ? "Uploading to Server..." : "Save Project & Rooms"}
        </button>
      </form>
    </div>
  );
}

const editStyles = {
  // ... existing styles ...
  container: { maxWidth: '700px', margin: '0 auto', padding: '40px 20px' },
  cancelBtn: { color: '#d63031', border: 'none', background: 'none', cursor: 'pointer', padding: 0 },
  form: { display: 'flex', flexDirection: 'column', gap: '15px' },
  label: { fontSize: '0.75rem', fontWeight: 'bold', color: '#636e72', textTransform: 'uppercase' },
  input: { padding: '12px', borderRadius: '4px', border: '1px solid #dfe6e9', fontSize: '1rem', marginBottom: '10px' },
  textarea: { padding: '12px', borderRadius: '4px', border: '1px solid #dfe6e9', fontSize: '1rem', minHeight: '80px', fontFamily: 'inherit' },
  roomHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '30px', borderTop: '2px solid #f1f1f1', paddingTop: '20px' },
  roomCard: { padding: '20px', backgroundColor: '#fff', border: '1px solid #eee', borderRadius: '8px', marginBottom: '20px', borderLeft: '5px solid #d63031', display: 'flex', flexDirection: 'column' },
  addBtn: { background: 'none', border: '1px solid #d63031', color: '#d63031', padding: '5px 15px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' },
  saveBtn: { marginTop: '30px', padding: '18px', backgroundColor: '#d63031', color: '#fff', border: 'none', borderRadius: '4px', fontWeight: 'bold', cursor: 'pointer', fontSize: '1.1rem' },
  // 🚨 NEW Style for logo section
  logoSection: { 
      padding: '15px', 
      backgroundColor: '#f8f9fa', 
      borderRadius: '8px', 
      border: '1px dashed #ced4da',
      display: 'flex',
      flexDirection: 'column'
  }
};