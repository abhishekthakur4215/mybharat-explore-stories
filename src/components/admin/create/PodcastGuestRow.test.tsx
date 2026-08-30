import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { PodcastGuestRow } from '@/components/admin/create/PodcastGuestRow';
import {
  createEmptyGuest,
  removeGuestById,
  type PodcastGuest,
} from '@/data/podcast-form';

const initialGuests: PodcastGuest[] = [
  { id: 'g1', name: 'First', location: 'Delhi', designation: 'Host' },
  { id: 'g2', name: 'Second', location: 'Mumbai', designation: 'Guest' },
  { id: 'g3', name: 'Third', location: 'Pune', designation: 'Speaker' },
];

function GuestListHarness({ start = initialGuests }: { start?: PodcastGuest[] }) {
  const [guests, setGuests] = useState(start);

  function patchGuest(guestId: string, patch: Partial<PodcastGuest>) {
    setGuests((prev) =>
      prev.map((guest) => (guest.id === guestId ? { ...guest, ...patch } : guest)),
    );
  }

  return (
    <div>
      {guests.map((guest, index) => (
        <PodcastGuestRow
          key={guest.id}
          guest={guest}
          rowNumber={index + 1}
          canRemove={guests.length > 1}
          imageInputId={`img-${guest.id}`}
          onPatch={patchGuest}
          onRemove={(guestId) =>
            setGuests((prev) => removeGuestById(prev, guestId))
          }
          onPickImage={() => {}}
        />
      ))}
    </div>
  );
}

describe('PodcastGuestRow remove', () => {
  it('removes the clicked guest instead of the last row', async () => {
    const user = userEvent.setup();
    render(<GuestListHarness />);

    expect(screen.getByDisplayValue('First')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Second')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Third')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Remove guest Second' }));

    expect(screen.getByDisplayValue('First')).toBeInTheDocument();
    expect(screen.queryByDisplayValue('Second')).not.toBeInTheDocument();
    expect(screen.getByDisplayValue('Third')).toBeInTheDocument();
  });

  it('removes the middle empty row, not the last one, after typing names', async () => {
    const user = userEvent.setup();
    render(
      <GuestListHarness
        start={[
          createEmptyGuest('row-1'),
          createEmptyGuest('row-2'),
          createEmptyGuest('row-3'),
        ]}
      />,
    );

    const nameInputs = screen.getAllByLabelText('Guest Name');
    await user.type(nameInputs[0], 'Alpha');
    await user.type(nameInputs[1], 'Beta');
    await user.type(nameInputs[2], 'Gamma');

    await user.click(screen.getByRole('button', { name: 'Remove guest Beta' }));

    expect(screen.getByDisplayValue('Alpha')).toBeInTheDocument();
    expect(screen.queryByDisplayValue('Beta')).not.toBeInTheDocument();
    expect(screen.getByDisplayValue('Gamma')).toBeInTheDocument();
  });

  it('removes seeta and keeps geeta when seeta Remove is clicked', async () => {
    const user = userEvent.setup();
    render(
      <GuestListHarness
        start={[
          { id: 'g1', name: '', location: '', designation: '' },
          { id: 'g2', name: 'ram', location: '', designation: '' },
          { id: 'g3', name: 'shyam', location: '', designation: '' },
          { id: 'g4', name: 'seeta', location: '', designation: '' },
          { id: 'g5', name: 'geeta', location: '', designation: '' },
        ]}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Remove guest seeta' }));

    expect(screen.queryByDisplayValue('seeta')).not.toBeInTheDocument();
    expect(screen.getByDisplayValue('geeta')).toBeInTheDocument();
    expect(screen.getByDisplayValue('ram')).toBeInTheDocument();
    expect(screen.getByDisplayValue('shyam')).toBeInTheDocument();
    expect(screen.getByText('Guest 4 — geeta')).toBeInTheDocument();
  });
});
