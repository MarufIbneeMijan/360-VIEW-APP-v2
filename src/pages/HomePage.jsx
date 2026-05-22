import { useNavigate } from 'react-router-dom';

export default function HomePage({ projects, loading }) {
  const navigate = useNavigate();

  return (
    <div style={styles.container}>
      <header style={styles.header}>
        <h1 style={{ color: '#d63031' }}>Studio <span style={{fontWeight: 300}}>360</span></h1>
        <button onClick={() => navigate('/create')} style={styles.primaryBtn}>+ Create New Project</button>
      </header>

      {loading ? (
        <p style={styles.msg}>Loading projects...</p>
      ) : projects.length === 0 ? (
        <div style={styles.emptyState}>
          <div style={{fontSize: '4rem'}}>📁</div>
          <h3>No projects found yet</h3>
          <p>Start by creating your first 360 virtual tour.</p>
        </div>
      ) : (
        <div style={styles.grid}>
          {projects.map(proj => (
            <div key={proj.id} style={styles.card} onClick={() => navigate(`/dashboard/${proj.id}`)}>
              <div style={styles.cardThumb}>360</div>
              <h3 style={styles.cardTitle}>{proj.name}</h3>
              <p style={styles.cardSub}>By {proj.author || "Unknown"}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const styles = {
  container: { padding: '60px 10%' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '50px', borderBottom: '2px solid #f1f1f1', paddingBottom: '20px' },
  primaryBtn: { padding: '12px 24px', backgroundColor: '#d63031', color: '#fff', border: 'none', borderRadius: '4px', fontWeight: 'bold', cursor: 'pointer' },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '30px' },
  card: { border: '1px solid #eee', borderRadius: '8px', padding: '15px', cursor: 'pointer', transition: 'box-shadow 0.3s' },
  cardThumb: { height: '160px', backgroundColor: '#fdf1f1', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ff7675', fontSize: '1.5rem', borderRadius: '4px' },
  cardTitle: { margin: '15px 0 5px 0', color: '#2d3436' },
  cardSub: { color: '#636e72', fontSize: '0.9rem', margin: 0 },
  emptyState: { textAlign: 'center', padding: '100px', color: '#b2bec3' }
};