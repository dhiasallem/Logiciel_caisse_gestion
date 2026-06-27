import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
});

// Intercepteur requête : ajoute le jeton JWT
api.interceptors.request.use((config) => {
  const jeton = localStorage.getItem('jeton');
  if (jeton) {
    config.headers.Authorization = `Bearer ${jeton}`;
  }
  return config;
});

// Intercepteur réponse : si 401, effacer la session et rediriger vers /connexion
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('jeton');
      localStorage.removeItem('utilisateur');
      window.location.replace('/connexion');
    }
    return Promise.reject(error);
  }
);

export default api;
