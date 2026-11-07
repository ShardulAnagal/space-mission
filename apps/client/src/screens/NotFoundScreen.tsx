import { Link } from 'react-router';
import { paths } from '../paths';

export function NotFoundScreen() {
  return (
    <main className="screen screen--center">
      <h1>Lost in space</h1>
      <p>There is nothing at this address.</p>
      <Link className="button" to={paths.title}>
        Back to the title screen
      </Link>
    </main>
  );
}
