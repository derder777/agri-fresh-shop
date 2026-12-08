import { handleRequest } from '../../worker/handler.js';

export const onRequest = ({ request, env }) => handleRequest(request, env);