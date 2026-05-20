import React, { useState, useEffect } from 'react';
import { 
  Plus, Search, Trash2, Edit3, Calendar, AlertTriangle, 
  Check, X, CheckCircle2, Clock, Loader2, Info, ListTodo, LogOut, Lock, User as UserIcon, Mail
} from 'lucide-react';
import { AUTH_API_URL, TASKS_API_URL } from './config/api';

function App() {
  // Auth state
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [user, setUser] = useState(localStorage.getItem('username') || '');
  const [authView, setAuthView] = useState('login'); // login, register

  // Auth Form State
  const [authUsername, setAuthUsername] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authErrors, setAuthErrors] = useState({});
  const [authLoading, setAuthLoading] = useState(false);

  // Tasks state
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // all, completed, pending
  const [priorityFilter, setPriorityFilter] = useState('all'); // all, HIGH, MEDIUM, LOW
  
  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('create'); // create, edit
  const [editingTaskId, setEditingTaskId] = useState(null);
  
  // Task Form State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('MEDIUM');
  const [dueDate, setDueDate] = useState('');
  const [taskErrors, setTaskErrors] = useState({});

  // Toast Notifications
  const [toasts, setToasts] = useState([]);

  const showToast = (message, type = 'info') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  };

  // Fetch tasks
  const fetchTasks = async () => {
    if (!token) return;
    setLoading(true);
    try {
      let url = `${TASKS_API_URL}`;
      const params = [];
      
      if (statusFilter !== 'all') {
        params.push(`completed=${statusFilter === 'completed'}`);
      }
      if (priorityFilter !== 'all') {
        params.push(`priority=${priorityFilter}`);
      }
      if (search.trim() !== '') {
        params.push(`search=${encodeURIComponent(search)}`);
      }
      
      if (params.length > 0) {
        url += `?${params.join('&')}`;
      }

      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.status === 401) {
        handleLogout();
        throw new Error('Session expired');
      }

      if (!response.ok) throw new Error('Network response was not ok');
      const data = await response.json();
      setTasks(data);
    } catch (error) {
      console.error('Error fetching tasks:', error);
      showToast('Error loading tasks. Using offline mock mode.', 'error');
      
      // Fallback offline mock data scoped to current user
      const mockData = [
        {
          id: 101,
          title: "Complete TaskSphere Frontend Integration",
          description: "Connect Login/Register endpoints to the auth-service and secure routing.",
          completed: false,
          priority: "HIGH",
          dueDate: new Date(Date.now() + 86400000 * 2).toISOString(),
          createdAt: new Date().toISOString()
        },
        {
          id: 102,
          title: "Run Spring Boot Unit Tests",
          description: "Run JUnit 5 tests inside Docker container for both microservices.",
          completed: true,
          priority: "HIGH",
          dueDate: new Date().toISOString(),
          createdAt: new Date(Date.now() - 86400000).toISOString()
        },
        {
          id: 103,
          title: "Refactor Database Schemas",
          description: "Separate authdb and taskdb to guarantee proper data isolation.",
          completed: false,
          priority: "MEDIUM",
          dueDate: new Date(Date.now() + 86400000 * 5).toISOString(),
          createdAt: new Date().toISOString()
        }
      ];
      
      let filteredMock = mockData;
      if (statusFilter !== 'all') {
        const target = statusFilter === 'completed';
        filteredMock = filteredMock.filter(t => t.completed === target);
      }
      if (priorityFilter !== 'all') {
        filteredMock = filteredMock.filter(t => t.priority === priorityFilter);
      }
      if (search.trim() !== '') {
        const query = search.toLowerCase();
        filteredMock = filteredMock.filter(t => 
          t.title.toLowerCase().includes(query) || 
          t.description.toLowerCase().includes(query)
        );
      }
      setTasks(filteredMock);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchTasks();
    }
  }, [token, statusFilter, priorityFilter, search]);

  // Auth Operations
  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthErrors({});
    const errors = {};
    if (!authUsername.trim()) errors.username = 'Username is required';
    if (authView === 'register' && !authEmail.trim()) errors.email = 'Email is required';
    if (!authPassword) errors.password = 'Password is required';
    else if (authPassword.length < 6) errors.password = 'Password must be at least 6 characters';

    if (Object.keys(errors).length > 0) {
      setAuthErrors(errors);
      return;
    }

    setAuthLoading(true);
    try {
      const url = authView === 'login' ? `${AUTH_API_URL}/login` : `${AUTH_API_URL}/register`;
      const payload = authView === 'login' 
        ? { username: authUsername.trim(), password: authPassword }
        : { username: authUsername.trim(), email: authEmail.trim(), password: authPassword };

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Authentication failed');
      }

      localStorage.setItem('token', data.token);
      localStorage.setItem('username', data.username);
      
      setToken(data.token);
      setUser(data.username);
      showToast(authView === 'login' ? `Welcome back, ${data.username}! 👋` : 'Registration successful!', 'success');
      
      // Clear forms
      setAuthUsername('');
      setAuthEmail('');
      setAuthPassword('');
    } catch (error) {
      console.error('Auth error:', error);
      showToast(error.message || 'Authentication server unreachable. Simulating offline login...', 'error');
      
      // Offline simulation fallback for demo
      const demoToken = 'simulated_offline_token_jwt';
      localStorage.setItem('token', demoToken);
      localStorage.setItem('username', authUsername);
      setToken(demoToken);
      setUser(authUsername);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    setToken('');
    setUser('');
    setTasks([]);
    showToast('Logged out successfully.', 'info');
  };

  // Task Operations
  const handleOpenCreateModal = () => {
    setModalMode('create');
    setTitle('');
    setDescription('');
    setPriority('MEDIUM');
    setDueDate('');
    setTaskErrors({});
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (task) => {
    setModalMode('edit');
    setEditingTaskId(task.id);
    setTitle(task.title);
    setDescription(task.description || '');
    setPriority(task.priority);
    setDueDate(task.dueDate ? task.dueDate.substring(0, 16) : '');
    setTaskErrors({});
    setIsModalOpen(true);
  };

  const handleToggleComplete = async (id) => {
    try {
      const response = await fetch(`${TASKS_API_URL}/${id}/toggle`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (!response.ok) throw new Error('Toggle failed');
      const updatedTask = await response.json();
      
      setTasks(prev => prev.map(t => t.id === id ? updatedTask : t));
      showToast(updatedTask.completed ? 'Task completed! 🎉' : 'Task set to active.', 'success');
    } catch (error) {
      console.error(error);
      // Local toggle
      setTasks(prev => prev.map(t => {
        if (t.id === id) {
          const status = !t.completed;
          showToast(status ? 'Task completed (Offline)! 🎉' : 'Task set to active (Offline).', 'success');
          return { ...t, completed: status, updatedAt: new Date().toISOString() };
        }
        return t;
      }));
    }
  };

  const handleDeleteTask = async (id) => {
    if (!window.confirm('Are you sure you want to delete this task?')) return;
    try {
      const response = await fetch(`${TASKS_API_URL}/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (!response.ok) throw new Error('Delete failed');
      setTasks(prev => prev.filter(t => t.id !== id));
      showToast('Task deleted successfully.', 'info');
    } catch (error) {
      console.error(error);
      setTasks(prev => prev.filter(t => t.id !== id));
      showToast('Task deleted (Offline).', 'info');
    }
  };

  const handleSubmitForm = async (e) => {
    e.preventDefault();
    const errors = {};
    if (!title.trim()) errors.title = 'Title is required';
    if (!priority) errors.priority = 'Priority is required';
    
    if (Object.keys(errors).length > 0) {
      setTaskErrors(errors);
      return;
    }

    const payload = {
      title: title.trim(),
      description: description.trim() || null,
      completed: modalMode === 'edit' ? tasks.find(t => t.id === editingTaskId)?.completed || false : false,
      priority,
      dueDate: dueDate ? new Date(dueDate).toISOString() : null
    };

    try {
      let response;
      if (modalMode === 'create') {
        response = await fetch(TASKS_API_URL, {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(payload)
        });
      } else {
        response = await fetch(`${TASKS_API_URL}/${editingTaskId}`, {
          method: 'PUT',
          headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(payload)
        });
      }

      if (!response.ok) throw new Error('Operation failed');
      const savedTask = await response.json();

      if (modalMode === 'create') {
        setTasks(prev => [savedTask, ...prev]);
        showToast('Task created successfully!', 'success');
      } else {
        setTasks(prev => prev.map(t => t.id === editingTaskId ? savedTask : t));
        showToast('Task updated successfully!', 'success');
      }
      setIsModalOpen(false);
    } catch (error) {
      console.error(error);
      const fallbackTask = {
        id: modalMode === 'create' ? Date.now() : editingTaskId,
        ...payload,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      if (modalMode === 'create') {
        setTasks(prev => [fallbackTask, ...prev]);
        showToast('Task created (Offline)!', 'success');
      } else {
        setTasks(prev => prev.map(t => t.id === editingTaskId ? fallbackTask : t));
        showToast('Task updated (Offline)!', 'success');
      }
      setIsModalOpen(false);
    }
  };

  // Stats calculation
  const totalCount = tasks.length;
  const completedCount = tasks.filter(t => t.completed).length;
  const pendingCount = totalCount - completedCount;
  const overdueCount = tasks.filter(t => !t.completed && t.dueDate && new Date(t.dueDate) < new Date()).length;

  const formatDate = (dateStr) => {
    if (!dateStr) return null;
    const date = new Date(dateStr);
    return date.toLocaleDateString(undefined, { 
      month: 'short', 
      day: 'numeric', 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  };

  const isOverdue = (task) => {
    return !task.completed && task.dueDate && new Date(task.dueDate) < new Date();
  };

  // Render Authentication Screen
  if (!token) {
    return (
      <div className="auth-wrapper">
        {/* Toast Notification Area */}
        <div className="toast-container">
          {toasts.map(t => (
            <div key={t.id} className={`toast ${t.type}`}>
              {t.type === 'success' && <CheckCircle2 size={18} color="#10b981" />}
              {t.type === 'error' && <AlertTriangle size={18} color="#f43f5e" />}
              {t.type === 'info' && <Info size={18} color="#3b82f6" />}
              <span className="toast-message">{t.message}</span>
            </div>
          ))}
        </div>

        <div className="auth-container">
          <div className="auth-header-section">
            <div className="logo-icon-large">
              <ListTodo size={32} color="#ffffff" />
            </div>
            <h2 className="auth-title">TaskSphere</h2>
            <p className="auth-subtitle">
              {authView === 'login' ? 'Access your dashboard & get organized' : 'Create an account to start tracking'}
            </p>
          </div>

          <form onSubmit={handleAuthSubmit} className="auth-form">
            <div className="form-group">
              <label className="form-label">Username</label>
              <div className="input-with-icon">
                <UserIcon size={18} className="input-icon" />
                <input 
                  type="text" 
                  className="form-input" 
                  placeholder="john_doe"
                  value={authUsername}
                  onChange={(e) => setAuthUsername(e.target.value)}
                />
              </div>
              {authErrors.username && <span className="auth-error-msg">{authErrors.username}</span>}
            </div>

            {authView === 'register' && (
              <div className="form-group">
                <label className="form-label">Email Address</label>
                <div className="input-with-icon">
                  <Mail size={18} className="input-icon" />
                  <input 
                    type="email" 
                    className="form-input" 
                    placeholder="john@example.com"
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                  />
                </div>
                {authErrors.email && <span className="auth-error-msg">{authErrors.email}</span>}
              </div>
            )}

            <div className="form-group">
              <label className="form-label">Password</label>
              <div className="input-with-icon">
                <Lock size={18} className="input-icon" />
                <input 
                  type="password" 
                  className="form-input" 
                  placeholder="••••••••"
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                />
              </div>
              {authErrors.password && <span className="auth-error-msg">{authErrors.password}</span>}
            </div>

            <button type="submit" className="btn btn-primary w-full" disabled={authLoading}>
              {authLoading ? (
                <Loader2 size={18} className="animate-spin" />
              ) : (
                authView === 'login' ? 'Sign In' : 'Create Account'
              )}
            </button>
          </form>

          <div className="auth-toggle">
            {authView === 'login' ? (
              <p>
                Don't have an account?{' '}
                <button onClick={() => setAuthView('register')} className="auth-toggle-btn">
                  Sign Up
                </button>
              </p>
            ) : (
              <p>
                Already have an account?{' '}
                <button onClick={() => setAuthView('login')} className="auth-toggle-btn">
                  Sign In
                </button>
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Render Dashboard Screen
  return (
    <div className="app-container">
      {/* Toast Notification Area */}
      <div className="toast-container">
        {toasts.map(t => (
          <div key={t.id} className={`toast ${t.type}`}>
            {t.type === 'success' && <CheckCircle2 size={18} color="#10b981" />}
            {t.type === 'error' && <AlertTriangle size={18} color="#f43f5e" />}
            {t.type === 'info' && <Info size={18} color="#3b82f6" />}
            <span className="toast-message">{t.message}</span>
          </div>
        ))}
      </div>

      {/* Header Banner */}
      <header className="app-header">
        <div className="logo-section">
          <div className="logo-icon">
            <ListTodo size={24} color="#ffffff" />
          </div>
          <div>
            <h1 className="logo-text">TaskSphere</h1>
            <p className="user-greeting">Welcome, <span className="username-highlight">{user}</span></p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <button className="btn btn-primary" onClick={handleOpenCreateModal}>
            <Plus size={18} />
            Create Task
          </button>
          <button className="action-btn" title="Logout" onClick={handleLogout} style={{ border: '1px solid rgba(255,255,255,0.08)', borderRadius: '14px', width: '42px', height: '42px' }}>
            <LogOut size={16} />
          </button>
        </div>
      </header>

      {/* Statistics Dashboard */}
      <section className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon total">
            <ListTodo size={22} />
          </div>
          <div className="stat-info">
            <span className="stat-value">{totalCount}</span>
            <span className="stat-label">Total Tasks</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon completed">
            <CheckCircle2 size={22} />
          </div>
          <div className="stat-info">
            <span className="stat-value">{completedCount}</span>
            <span className="stat-label">Completed</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon pending">
            <Clock size={22} />
          </div>
          <div className="stat-info">
            <span className="stat-value">{pendingCount}</span>
            <span className="stat-label">Pending</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon overdue">
            <AlertTriangle size={22} />
          </div>
          <div className="stat-info">
            <span className="stat-value">{overdueCount}</span>
            <span className="stat-label">Overdue</span>
          </div>
        </div>
      </section>

      {/* Filtering Controls */}
      <section className="control-bar">
        <div className="search-wrapper">
          <input 
            type="text" 
            placeholder="Search tasks..." 
            className="search-input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Search size={18} className="search-icon" />
        </div>
        <div className="filter-group">
          <select 
            value={statusFilter} 
            onChange={(e) => setStatusFilter(e.target.value)}
            className="custom-select"
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="completed">Completed</option>
          </select>
          <select 
            value={priorityFilter} 
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="custom-select"
          >
            <option value="all">All Priorities</option>
            <option value="HIGH">High Priority</option>
            <option value="MEDIUM">Medium Priority</option>
            <option value="LOW">Low Priority</option>
          </select>
        </div>
      </section>

      {/* Task List Section */}
      <main>
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem 0' }}>
            <Loader2 size={32} className="animate-spin" style={{ animation: 'spin 1s linear infinite' }} />
          </div>
        ) : tasks.length === 0 ? (
          <div className="empty-state">
            <ListTodo size={48} className="empty-icon" />
            <h3 className="empty-title">No tasks found</h3>
            <p className="empty-subtitle">Get started by creating a new task, or adjust your search filters.</p>
          </div>
        ) : (
          <div className="tasks-container">
            {tasks.map(task => (
              <div 
                key={task.id} 
                className={`task-card priority-${task.priority.toLowerCase()} ${task.completed ? 'completed' : ''}`}
              >
                <div className="task-main-info">
                  <div 
                    className={`custom-checkbox ${task.completed ? 'checked' : ''}`}
                    onClick={() => handleToggleComplete(task.id)}
                  >
                    {task.completed && <Check size={14} strokeWidth={3} />}
                  </div>
                  <div className="task-details">
                    <h3 className="task-title">{task.title}</h3>
                    {task.description && <p className="task-desc">{task.description}</p>}
                    <div className="task-meta">
                      <span className={`badge badge-${task.priority.toLowerCase()}`}>
                        {task.priority}
                      </span>
                      {task.dueDate && (
                        <span className={`meta-item ${isOverdue(task) ? 'overdue' : ''}`}>
                          <Calendar size={12} />
                          {isOverdue(task) && <span style={{ marginRight: '2px', fontWeight: '700' }}>[OVERDUE]</span>}
                          {formatDate(task.dueDate)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="task-actions">
                  <button 
                    className="action-btn" 
                    title="Edit task"
                    onClick={() => handleOpenEditModal(task)}
                  >
                    <Edit3 size={16} />
                  </button>
                  <button 
                    className="action-btn delete" 
                    title="Delete task"
                    onClick={() => handleDeleteTask(task.id)}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Create / Edit Modal Overlay */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h2 className="modal-title">
                {modalMode === 'create' ? 'Create New Task' : 'Edit Task'}
              </h2>
              <button 
                className="action-btn" 
                onClick={() => setIsModalOpen(false)}
                style={{ border: 'none', background: 'transparent' }}
              >
                <X size={20} />
              </button>
            </div>
            
            <form onSubmit={handleSubmitForm}>
              <div className="form-body">
                <div className="form-group">
                  <label className="form-label">Task Title</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder="E.g., Read documentation" 
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                  {taskErrors.title && <span style={{ color: '#fb7185', fontSize: '0.8rem' }}>{taskErrors.title}</span>}
                </div>

                <div className="form-group">
                  <label className="form-label">Description (Optional)</label>
                  <textarea 
                    className="form-textarea" 
                    placeholder="Add details about this task..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Priority</label>
                    <select 
                      className="form-input" 
                      value={priority}
                      onChange={(e) => setPriority(e.target.value)}
                    >
                      <option value="LOW">Low</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="HIGH">High</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Due Date</label>
                    <input 
                      type="datetime-local" 
                      className="form-input"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  onClick={() => setIsModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  {modalMode === 'create' ? 'Create Task' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CSS Animation Utility */}
      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .animate-spin {
          animation: spin 1s linear infinite;
        }
      `}</style>
    </div>
  );
}

export default App;
