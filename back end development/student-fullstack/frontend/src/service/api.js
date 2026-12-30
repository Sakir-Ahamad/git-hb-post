
const API_URL = import.meta.env.VITE_API_URL;

async function apiRequest(endpoint, options = {}) {
    const token = localStorage.getItem("token");

    const headers = {
        "Content-Type": "application/json",
        ...(options.headers || {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {})
    };

    const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers
    });

    //const data = await response.json();
     const text = await response.text(); const data = text ? JSON.parse(text) : null;
    if (!response.ok) {
        throw new Error(data.message || "API request failed");
    }

    return data;
}

export default apiRequest;


