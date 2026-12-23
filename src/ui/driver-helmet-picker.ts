import { driverHelmetIds, driverHelmets, readDriverHelmet } from '../content/driver-helmet-choice';
import { saveSettings, settings } from '../settings';

export function driverHelmetPicker() {
  const options = ['auto', ...driverHelmetIds].map(id => {
    const choice = readDriverHelmet(id);
    const name = choice === 'auto' ? '随车搭配' : driverHelmets[choice].name;
    return `<option value="${choice}"${choice === settings.driverHelmet ? ' selected' : ''}>${name}</option>`;
  });
  return `<label class="driver-helmet-picker">赛车头盔<select name="driver-helmet">${options.join('')}</select></label>`;
}

export function changeDriverHelmet(value: string) {
  settings.driverHelmet = readDriverHelmet(value);
  saveSettings();
}
