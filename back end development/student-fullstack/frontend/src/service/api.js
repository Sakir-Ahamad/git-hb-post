const API_URL=import.meta.env.VITE_API_URL;

//common API function
async function apiRequest(endpoint,options={}) {
    const response = await fetch (`${API_URL}${endpoint}`,options);
   if(!response.ok){
    throw new Error("API Request Failed");

   } 

   return response.json();
}

export default apiRequest;







