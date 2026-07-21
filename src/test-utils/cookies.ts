import Cookies from 'js-cookie';

export function setAuthToken(token = 'test-token') {
  Cookies.set('token', token);
}

export function clearAuthToken() {
  Cookies.remove('token');
}
