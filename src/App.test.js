import { render, screen, fireEvent } from '@testing-library/react';
import App from './App';

afterEach(() => {
  localStorage.clear();
});

test('renders Desk Buddy application', () => {
  render(<App />);
  const titleElements = screen.getAllByText(/desk buddy/i);
  expect(titleElements.length).toBeGreaterThan(0);
});

test('allows logging in again after logout without losing account data', () => {
  localStorage.setItem(
    'user',
    JSON.stringify({ name: 'Alex', username: 'alex', password: 'secret' })
  );
  localStorage.setItem('loggedIn', 'false');

  render(<App />);

  // Initial login
  fireEvent.change(screen.getByPlaceholderText('Username'), {
    target: { value: 'alex' },
  });
  fireEvent.change(screen.getByPlaceholderText('Password'), {
    target: { value: 'secret' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Login' }));

  expect(screen.getByText(/Welcome back, Alex/i)).toBeInTheDocument();
  expect(localStorage.getItem('loggedIn')).toBe('true');

  // Logout preserves user account and clears session flag
  fireEvent.click(screen.getByRole('button', { name: /Logout/i }));

  expect(screen.getByRole('heading', { name: 'Login' })).toBeInTheDocument();
  expect(localStorage.getItem('loggedIn')).toBe('false');
  expect(JSON.parse(localStorage.getItem('user'))).toEqual({
    name: 'Alex',
    username: 'alex',
    password: 'secret',
  });

  // Log back in with the same credentials
  fireEvent.change(screen.getByPlaceholderText('Username'), {
    target: { value: 'alex' },
  });
  fireEvent.change(screen.getByPlaceholderText('Password'), {
    target: { value: 'secret' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Login' }));

  expect(screen.getByText(/Welcome back, Alex/i)).toBeInTheDocument();
  expect(localStorage.getItem('loggedIn')).toBe('true');
});
