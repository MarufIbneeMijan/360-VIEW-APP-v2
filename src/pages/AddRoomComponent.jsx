import React, { useState } from 'react';
import axios from 'axios';

const AddRoomComponent = ({ projectId, onUploadSuccess }) => {
  const [loading, setLoading] = useState(false);
    
  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Quick Title Prompt
    const title = prompt("Enter a name for this new room (e.g., Kitchen, Balcony):");
    if (!title) return;

    const description  = prompt("Enter a description for this new room (e.g., Kitchen, Balcony):");
    if (!title) return;

    const formData = new FormData();
    formData.append("file", file);
    formData.append("title", title);
    formData.append("description", description);

    setLoading(true);
    try {
      const response = await axios.post(
        `http://127.0.0.1:8000/api/projects/${projectId}/add-room`, 
        formData
      );

      if (response.data.status === "success") {
        alert("✅ Room added successfully!");
        onUploadSuccess(); // This triggers the refresh in TourEditor
      }
    } catch (err) {
      console.error("Upload error:", err);
      alert("❌ Failed to upload image. Check backend logs.");
    } finally {
      setLoading(false);
      e.target.value = null; // Reset input
    }
  };

  return (
    <div style={styles.container}>
      <label htmlFor="add-room-input" style={loading ? styles.buttonDisabled : styles.button}>
        {loading ? "⌛ Uploading..." : "➕ Add New Room"}
      </label>
      <input 
        id="add-room-input"
        type="file" 
        accept="image/*" 
        onChange={handleFileChange} 
        disabled={loading}
        style={{ display: 'none' }} 
      />
    </div>
  );
};

const styles = {
  container: {
    marginTop: '20px',
    width: '100%',
  },
  button: {
    display: 'block',
    padding: '12px',
    backgroundColor: '#FFB800', // Matches your "here" text color in the screenshot
    color: '#000',
    textAlign: 'center',
    borderRadius: '8px',
    cursor: 'pointer',
    fontWeight: 'bold',
    fontSize: '0.9rem',
    boxShadow: '0 2px 5px rgba(0,0,0,0.1)',
    transition: 'transform 0.2s'
  },
  buttonDisabled: {
    display: 'block',
    padding: '12px',
    backgroundColor: '#ccc',
    color: '#666',
    textAlign: 'center',
    borderRadius: '8px',
    cursor: 'not-allowed'
  }
};

export default AddRoomComponent;