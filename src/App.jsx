import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import HomePage from './pages/HomePage';
import DashboardPage from './pages/DashboardPage';
import ProjectEditor from './pages/ProjectEditor';
import TourEditor from './pages/TourEditor';
import ThreeSixtyView from './pages/360View';
const API_BASE = "http://192.168.68.106:8000/api";

export default function App() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchProjects = async () => {
    try {
      const res = await fetch(`${API_BASE}/projects/list`);
      if (res.ok) {
        const data = await res.json();
        setProjects(data);
      }
    } catch (err) {
      console.error("Backend connection failed.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchProjects(); }, []);

  return (
    <Router>
      <div style={globalStyles.appContainer}>
        <Routes>
          <Route path="/" element={<HomePage projects={projects} loading={loading} />} />
          <Route path="/dashboard/:id" element={<DashboardPage onRefresh={fetchProjects} API_BASE={API_BASE} />} />
          <Route path="/edit/:id" element={<ProjectEditor isEdit={true} onSave={fetchProjects} API_BASE={API_BASE} />} />
          <Route path="/create" element={<ProjectEditor isEdit={false} onSave={fetchProjects} API_BASE={API_BASE} />} />
          <Route path="/tour-editor/:id" element={<TourEditor API_BASE={API_BASE} />} />
          <Route path="/view-360/:activeProjectId" element={<ThreeSixtyView API_BASE={API_BASE}  />} />
          <Route path="/viewer/:activeProjectId" element={<ThreeSixtyView />} />
        </Routes>
      </div>
    </Router>
  );
}

const globalStyles = {
  appContainer: { backgroundColor: '#ffffff', minHeight: '100vh', color: '#1a1a1a', fontFamily: 'Segoe UI, sans-serif' }
};