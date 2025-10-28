import axios from 'axios';

export const API = axios.create({
  baseURL: 'http://YOUR_API_URL_HERE/api', // <-- Replace with your API URL
});
