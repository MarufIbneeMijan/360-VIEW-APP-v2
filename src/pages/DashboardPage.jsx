import { useParams, useNavigate } from 'react-router-dom';
import React, { useState, useEffect } from 'react';
import axios from 'axios';
export default function DashboardPage({ API_BASE, onRefresh }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [proj, setProj] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isStartingEngine, setIsStartingEngine] = useState(false);
  const [projects, setProjects] = useState([]);
  useEffect(() => {
    setLoading(true);
    fetch(`${API_BASE}/projects/list`)
      .then(res => res.json())
      .then(list => {
        const found = list.find(p => p.id === id);
        setProj(found || null); // Ensure it's null if not found
        setLoading(false);
      })
      .catch(err => {
        console.error("Error:", err);
        setLoading(false);
      });
  }, [id, API_BASE]);
  // COPY LOGIC ----
const copyViewerLink = (projectId) => {
    const viewerUrl = `${window.location.origin}/viewer/${projectId}`;

    // 1. Try Modern Clipboard API (Works on Localhost/HTTPS)
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(viewerUrl)
            .then(() => alert("📋 Link copied!"))
            .catch(() => fallbackCopy(viewerUrl));
    } else {
        // 2. Fallback for Phone/Non-HTTPS
        fallbackCopy(viewerUrl);
    }
};

// The Fallback Method (Works everywhere)
const fallbackCopy = (text) => {
    const textArea = document.createElement("textarea");
    textArea.value = text;
    document.body.appendChild(textArea);
    textArea.select();
    try {
        document.execCommand('copy');
        alert("📋 Link copied (fallback mode)!");
    } catch (err) {
        console.error('Fallback copy failed', err);
    }
    document.body.removeChild(textArea);
};
  // --- DELETE LOGIC ---
  const handleDeleteProject = async (id) => {
    // 1. Always confirm before a destructive action
    if (!window.confirm("⚠️ Are you sure? This will permanently delete all rooms and hotspots.")) {
        return;
    }

    try {
        await axios.delete(`http://127.0.0.1:8000/api/projects/${id}`);
        
        // 2. Refresh your project list after successful deletion
        setProjects(proj => proj.filter(p => p.id !== id));
        
        alert("✅ Project removed successfully.");
    } catch (err) {
        console.error("Delete failed:", err);
        alert("❌ Failed to delete project.");
    }
};

  // --- ENGINE LAUNCH LOGIC ---
  const handleLaunch360 = async () => {
    if (!proj) return;
    try {
      // Send the whole project metadata to the engine
      const res = await fetch(`${API_BASE}/engine/feed`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            project_id: proj.id,
            rooms: proj.sections[0].rooms
        })
      });

      if (res.ok) {
        setIsStartingEngine(true);
        setTimeout(() => {
          setIsStartingEngine(false);
          // Optional: Navigate to your in-browser viewer if you have one
          navigate(`/view-360/${id}`);
        }, 10000);
      }
    } catch (err) {
      console.error("Engine Error:", err);
      alert("Failed to connect to Python Engine.");
    }
  };

  // --- 🛡️ CRITICAL GUARDS: Must be before the final return ---
  if (loading) {
    return (
      <div style={dashStyles.statusContainer}>
        <div className="spinner"></div>
        <p style={{color: '#d63031', fontWeight: 'bold'}}>Accessing Server Data...</p>
      </div>
    );
  }

  if (!proj) {
    return (
      <div style={dashStyles.statusContainer}>
        <h2 style={{color: '#d63031'}}>Project Not Found</h2>
        <button onClick={() => navigate('/')} style={dashStyles.deleteBtn}>Return to Gallery</button>
      </div>
    );
  }

  // --- FINAL RENDER (Safe to use proj.name now) ---
  return (
    <div style={dashStyles.container}>
      <aside style={dashStyles.sidebar}>
        <button onClick={() => navigate('/')} style={dashStyles.backLink}>← Back to Projects</button>
        <div style={dashStyles.activeIndicator}>
          <h3>Current Selection</h3>
          <p>{proj.name}</p>
        </div>
      </aside>

      <main style={dashStyles.main}>
        <div style={dashStyles.header}>
          <h1>{proj.name}</h1>
          <div style={dashStyles.btnGroup}>
            <button style={dashStyles.launchBtn} onClick={handleLaunch360}>
              🚀 Launch 360 View
            </button>
            <button style={dashStyles.secondaryBtn} onClick={() => navigate(`/tour-editor/${id}`)}>
              Open Tour Editor
            </button>
            <button 
            onClick={() => copyViewerLink(id)} 
            style={dashStyles.secondaryBtn}
        >
            🔗 Copy Share Link
        </button>
            <button style={dashStyles.deleteBtn} onClick={()=>handleDeleteProject(id)}>
              🗑️ Delete Project
            </button>
          </div>
        </div>

        <section style={dashStyles.content}>
          <div style={dashStyles.infoCard}>
            <h4 style={{color: '#d63031', marginBottom: '15px'}}>Project Data</h4>
            <p><strong>Author:</strong> {proj.author}</p>
            <p><strong>Rooms:</strong> {proj.sections?.[0]?.rooms?.length || 0}</p>
            <p><strong>ID:</strong> {proj.id}</p>
          </div>
        </section>
      </main>

      {/* --- ENGINE STARTING MODAL --- */}
      {isStartingEngine && (
        <div style={modalStyles.overlay}>
          <div style={modalStyles.card}>
            <div className="spinner"></div>
            <h2 style={{ color: '#d63031', marginTop: '20px' }}>Igniting 360 Engine</h2>
            <p style={{ color: '#636e72', textAlign: 'center' }}>
              Preparing GPU textures for {proj.name}...
            </p>
            <div style={modalStyles.progressBarContainer}>
              <div className="progress-bar-fill"></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const dashStyles = {
  container: { display: 'flex', height: '100vh', backgroundColor: '#fff' },
  sidebar: { width: '300px', backgroundColor: '#fcfcfc', borderRight: '1px solid #eee', padding: '40px 20px' },
  backLink: { background: 'none', border: 'none', color: '#d63031', cursor: 'pointer', marginBottom: '30px', fontSize: '1rem', fontWeight: '600' },
  activeIndicator: { padding: '20px', backgroundColor: '#fff5f5', borderRadius: '8px', borderLeft: '4px solid #d63031' },
  main: { flex: 1, padding: '60px' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '40px' },
  btnGroup: { display: 'flex', gap: '10px' },
  content: { marginTop: '20px' },
  infoCard: { padding: '30px', border: '1px solid #eee', borderRadius: '12px', lineHeight: '1.8' },
  statusContainer: { display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', height: '100vh', gap: '15px' },
  launchBtn: { backgroundColor: '#d63031', color: '#fff', border: 'none', padding: '12px 24px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' },
  secondaryBtn: { backgroundColor: '#fff', color: '#2d3436', border: '1px solid #dfe6e9', padding: '12px 24px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' },
  deleteBtn: { backgroundColor: '#fff', color: '#d63031', border: '1px solid #d63031', padding: '12px 24px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }
};

const modalStyles = {
  overlay: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(255, 255, 255, 0.95)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 2000 },
  card: { backgroundColor: '#fff', padding: '40px', borderRadius: '12px', boxShadow: '0 20px 40px rgba(0,0,0,0.1)', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center' },
  progressBarContainer: { width: '100%', height: '4px', backgroundColor: '#eee', borderRadius: '2px', marginTop: '25px', overflow: 'hidden' }
};