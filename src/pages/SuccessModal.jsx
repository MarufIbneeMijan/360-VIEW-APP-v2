import React from 'react';

const SuccessModal = ({ message, onClose }) => {
  return (
    <div style={styles.overlay}>
      <div style={styles.card}>
        <div style={styles.iconCircle}>✓</div>
        <h2 style={styles.title}>Success!</h2>
        <p style={styles.message}>{message}</p>
        <button onClick={onClose} style={styles.button}>Great!</button>
      </div>
    </div>
  );
};

const styles = {
  overlay: {
    position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.8)',
    display: 'flex', justifyContent: 'center', alignItems: 'center',
    zIndex: 9999, backdropFilter: 'blur(4px)'
  },
  card: {
    backgroundColor: '#fff', padding: '40px', borderRadius: '16px',
    textAlign: 'center', width: '320px', boxShadow: '0 20px 40px rgba(0,0,0,0.4)'
  },
  iconCircle: {
    width: '60px', height: '60px', backgroundColor: '#2ecc71',
    color: '#fff', borderRadius: '50%', display: 'flex',
    alignItems: 'center', justifyContent: 'center',
    fontSize: '30px', margin: '0 auto 20px auto'
  },
  title: { margin: '0 0 10px 0', color: '#333' },
  message: { color: '#666', marginBottom: '25px' },
  button: {
    width: '100%', padding: '12px', backgroundColor: '#d63031',
    color: '#fff', border: 'none', borderRadius: '8px',
    cursor: 'pointer', fontWeight: 'bold'
  }
};

export default SuccessModal;