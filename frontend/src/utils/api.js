import axios from 'axios'

// Base URL for the FastAPI backend. Change this if you run the backend on a
// different port or host.
const API_BASE_URL = 'http://localhost:8000'

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
})

// Turn backend error responses into friendly, readable messages.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const detail = error?.response?.data?.detail
    const message = Array.isArray(detail)
      ? detail.map((d) => d.msg).join(', ')
      : detail || 'Something went wrong. Please check your internet connection and try again.'
    return Promise.reject(new Error(message))
  }
)

export default api
export { API_BASE_URL }
