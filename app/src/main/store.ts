import Store from 'electron-store';
import { DEFAULT_ENABLED_PETS, DEFAULT_SETTINGS } from '../shared/constants';
import { EnabledPetsMap, PetSettings } from '../shared/types';

export class SettingsStore {
  private readonly store: Store<PetSettings>;

  constructor() {
    this.store = new Store<PetSettings>({
      name: 'codepal-settings',
      defaults: DEFAULT_SETTINGS,
      schema: {
        visible: { type: 'boolean', default: DEFAULT_SETTINGS.visible },
        scale: { type: 'number', enum: [2, 3, 4, 5, 6], default: DEFAULT_SETTINGS.scale },
        walkSpeed: {
          type: 'string',
          enum: ['slow', 'normal', 'fast', 'zoomies'],
          default: DEFAULT_SETTINGS.walkSpeed,
        },
        sleepAfterMinutes: {
          type: 'number',
          minimum: 0,
          maximum: 120,
          default: DEFAULT_SETTINGS.sleepAfterMinutes,
        },
        launchAtLogin: { type: 'boolean', default: DEFAULT_SETTINGS.launchAtLogin },
        enabledPets: {
          type: 'object',
          default: DEFAULT_ENABLED_PETS,
          properties: {
            human: { type: 'boolean', default: true },
            'cat-charcoal': { type: 'boolean', default: true },
            'cat-tuxedo': { type: 'boolean', default: true },
            'cat-tabby': { type: 'boolean', default: true },
          },
          additionalProperties: false,
        },
      },
    });
  }

  getAll(): PetSettings {
    const rawEnabled = this.store.get('enabledPets') as Partial<EnabledPetsMap> | undefined;
    const enabledPets: EnabledPetsMap = {
      human: rawEnabled?.human ?? DEFAULT_ENABLED_PETS.human,
      'cat-charcoal': rawEnabled?.['cat-charcoal'] ?? DEFAULT_ENABLED_PETS['cat-charcoal'],
      'cat-tuxedo': rawEnabled?.['cat-tuxedo'] ?? DEFAULT_ENABLED_PETS['cat-tuxedo'],
      'cat-tabby': rawEnabled?.['cat-tabby'] ?? DEFAULT_ENABLED_PETS['cat-tabby'],
    };

    return {
      visible: this.store.get('visible'),
      scale: this.store.get('scale'),
      walkSpeed: this.store.get('walkSpeed'),
      sleepAfterMinutes: this.store.get('sleepAfterMinutes'),
      launchAtLogin: this.store.get('launchAtLogin'),
      enabledPets,
    };
  }

  update(patch: Partial<PetSettings>): PetSettings {
    if (patch.visible !== undefined) this.store.set('visible', patch.visible);
    if (patch.scale !== undefined) this.store.set('scale', patch.scale);
    if (patch.walkSpeed !== undefined) this.store.set('walkSpeed', patch.walkSpeed);
    if (patch.sleepAfterMinutes !== undefined) {
      this.store.set('sleepAfterMinutes', patch.sleepAfterMinutes);
    }
    if (patch.launchAtLogin !== undefined) {
      this.store.set('launchAtLogin', patch.launchAtLogin);
    }
    if (patch.enabledPets !== undefined) {
      const merged: EnabledPetsMap = {
        ...this.getAll().enabledPets,
        ...patch.enabledPets,
      };
      this.store.set('enabledPets', merged);
    }
    return this.getAll();
  }
}
