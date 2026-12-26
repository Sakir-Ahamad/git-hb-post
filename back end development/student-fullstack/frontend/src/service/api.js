const API_URL=import.meta.env.API_URL;

//common API function
async function apiRequest(endpoint,option={}) {
    const response =await fetch (`${API_URL}${endpoint}`,option);
   if(!response.ok){
    throw new Error("API Request Failed");
   } 

   return response.json();
}

export default apiRequest;