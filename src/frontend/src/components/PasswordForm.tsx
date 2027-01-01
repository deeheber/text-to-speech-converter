import { useState, type SyntheticEvent } from 'react';
import { login, requestError } from '../api';
import { saveSession } from '../session';

import '../styles/PasswordForm.css';

function messageFor(err: unknown) {
  const status = requestError(err).response?.statusCode;

  if (status === 401) {
    return 'Incorrect password.';
  }

  if (status === 429) {
    return 'Too many attempts. Wait a minute and try again.';
  }

  return "Couldn't reach the server. Try again.";
}

type Props = { onUnlocked: () => void; notice?: string };

function PasswordForm({ onUnlocked, notice }: Props) {
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState(notice || '');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: SyntheticEvent) => {
    event.preventDefault();

    const given = password;

    setPassword('');
    setMessage('');
    setIsSubmitting(true);

    try {
      const { token, expiresAt } = await login(given);

      saveSession({ token, expiresAt });
      setIsSubmitting(false);
      onUnlocked();
    } catch (err) {
      setMessage(messageFor(err));
      setIsSubmitting(false);
    }
  };

  return (
    <div className="container passwordForm">
      <h1>Text to speech converter</h1>
      <form onSubmit={handleSubmit}>
        <label htmlFor="site-password">Password</label>
        <input
          id="site-password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <button type="submit" disabled={isSubmitting}>
          Unlock
        </button>
        {message && <p role="alert">{message}</p>}
      </form>
    </div>
  );
}

export default PasswordForm;
