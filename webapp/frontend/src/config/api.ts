// API Configuration
const API_CONFIG = {
  // Backend API base URL
  BASE_URL: 'http://localhost:8000',
  
  // API endpoints
  ENDPOINTS: {
    TASKS_ACTIVE: '/v1/tasks/active',
    TASKS_SUBMIT: '/v1/tasks/submit',
    TASKS_STATUS: '/v1/tasks/{id}/status',
    TASKS_EVENTS: '/v1/tasks/{id}/events',
    WORKFLOWS: '/v1/workflows',
    API_KEYS: '/v1/api-keys'
  }
}

// Helper function to get API URL (returns relative path for Vite proxy)
export const getApiUrl = (endpoint: string, params?: Record<string, string>) => {
  let url = endpoint
  
  // Replace path parameters
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      url = url.replace(`{${key}}`, value)
    })
  }
  
  return url
}

// Export API configuration
export default API_CONFIG