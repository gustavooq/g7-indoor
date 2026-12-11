import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { DeviceEditor } from '../DeviceEditor';
import { createDefaultDeviceConfig, type DeviceDoc } from '../../types/models';

describe('DeviceEditor', () => {
  it('copies config from another TV via deep clone without mutating source TV', () => {
    const cfgA = createDefaultDeviceConfig();
    cfgA.drive.folderUrl = 'https://drive.google.com/drive/folders/TV_A';
    const tvA: DeviceDoc = {
      id: 'tv-a',
      ownerUid: 'u1',
      playerUid: 'p1',
      name: 'TV Sala',
      config: cfgA,
      createdAt: 1,
      updatedAt: 1,
    };

    const tvB: DeviceDoc = {
      id: 'tv-b',
      ownerUid: 'u1',
      playerUid: 'p2',
      name: 'TV Cozinha',
      config: createDefaultDeviceConfig(),
      createdAt: 2,
      updatedAt: 2,
    };

    const onSave = vi.fn(async () => {});
    const { getByLabelText, getByText } = render(
      <DeviceEditor
        device={tvB}
        otherDevices={[tvA]}
        onSave={onSave}
        onDelete={vi.fn(async () => {})}
      />
    );

    fireEvent.click(getByText('Aparelho'));
    const select = getByLabelText('Copiar configuração de outra TV');
    fireEvent.change(select, { target: { value: 'tv-a' } });

    fireEvent.click(getByText('Mídia'));
    const folderInput = getByLabelText('Link da pasta pública do Google Drive') as HTMLInputElement;
    expect(folderInput.value).toBe('https://drive.google.com/drive/folders/TV_A');

    fireEvent.change(folderInput, { target: { value: 'https://drive.google.com/drive/folders/TV_B_NEW' } });
    // Source TV A must remain untouched
    expect(tvA.config.drive.folderUrl).toBe('https://drive.google.com/drive/folders/TV_A');
    expect(getByText('Salvar Alterações')).toBeTruthy();
  });
});
