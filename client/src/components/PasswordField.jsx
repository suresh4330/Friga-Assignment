import { useState } from 'react';
import TextField from './TextField.jsx';

export default function PasswordField(props) {
  const [shown, setShown] = useState(false);
  return (
    <TextField label="Password" type={shown ? 'text' : 'password'} {...props}>
      <button type="button" className="show-password" aria-pressed={shown} onClick={() => setShown(!shown)}>
        {shown ? 'Hide' : 'Show'}
        <span className="visually-hidden"> password</span>
      </button>
    </TextField>
  );
}
