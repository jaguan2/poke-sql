import type { SafariFleeLimit } from "../safari/types";
import { PersonalizationPage } from "./PersonalizationPage";
import ballThemes from "../../shared/pokemon/ball-themes.json" with { type: "json" };
import { version } from "../../../package.json";
import { OfflineDownloads } from "../../shared/ui/OfflineDownloads";

import { useSounds } from "../../shared/sound";

function Volume({ label, value, change, disabled }: {
  label: string; value: number; change: (value: number) => void; disabled?: boolean;
}) {
  const percent = Math.round(value * 100);
  return <label className="volume-setting">
    <strong>{label}</strong>
    <input type="range" aria-label={label} min={0} max={100} step={1} value={percent} disabled={disabled}
      aria-valuetext={percent + "%"} onChange={event => change(event.target.valueAsNumber / 100)} />
    <span>{percent}%</span>
  </label>;
}

interface Props {
  musicVolume: number; musicMuted: boolean; onMusicVolumeChange: (volume: number) => void;
  ballTheme: string; autocomplete: boolean; safariFleeAfter: SafariFleeLimit; saveError: boolean;
  onThemeChange: (id: string) => void; onAutocompleteChange: (enabled: boolean) => void;
  onSafariFleeAfterChange: (limit: SafariFleeLimit) => void; onDone: () => void;
  skipIntroductions: boolean; skipCaptures: boolean; musicEnabled: boolean;
  onSkipIntroductionsChange: (enabled: boolean) => void; onSkipCapturesChange: (enabled: boolean) => void; onMusicEnabledChange: (enabled: boolean) => void;
}

export function Settings({ musicVolume, musicMuted, onMusicVolumeChange, ballTheme, autocomplete, safariFleeAfter, saveError, onThemeChange, onAutocompleteChange, onSafariFleeAfterChange, onDone, skipIntroductions, skipCaptures, musicEnabled, onSkipIntroductionsChange, onSkipCapturesChange, onMusicEnabledChange }: Props) {
  const sounds = useSounds();
  return <PersonalizationPage title="Settings" description="Themes, gameplay, audio and SQL preferences." saveError={saveError || sounds.saveError} onDone={onDone}>
    <section className="profile-section" aria-labelledby="gameplay-preferences-title">
      <h3 id="gameplay-preferences-title">Gameplay</h3>
      <label className="autocomplete-setting"><span><strong>Skip encounter introductions</strong><small>Show encounter text and Catch/Run immediately.</small></span>
        <input type="checkbox" role="switch" aria-label="Skip encounter introductions" checked={skipIntroductions} onChange={event => onSkipIntroductionsChange(event.target.checked)} /></label>
      <label className="autocomplete-setting"><span><strong>Skip catch animations</strong><small>Show the catch result as soon as your SQL is verified.</small></span>
        <input type="checkbox" role="switch" aria-label="Skip catch animations" checked={skipCaptures} onChange={event => onSkipCapturesChange(event.target.checked)} /></label>
    </section>
    <section className="profile-section" aria-labelledby="audio-preferences-title">
      <h3 id="audio-preferences-title">Audio</h3>
      <Volume label="Master volume" value={sounds.master} change={sounds.changeMaster} />
      {sounds.master === 0 && <p>All sounds are muted. Raise master volume to hear them again.</p>}
      <label className="autocomplete-setting"><span><strong>Background music</strong><small>{musicMuted ? "Player muted. Adjust music volume to unmute." : "Area themes and playlists."}</small></span>
        <input type="checkbox" role="switch" aria-label="Background music" checked={musicEnabled} onChange={event => onMusicEnabledChange(event.target.checked)} /></label>
      <Volume label="Music volume" value={musicVolume} change={onMusicVolumeChange} disabled={!musicEnabled} />
      <label className="autocomplete-setting"><span><strong>Sound effects</strong><small>Opening the Bag, encounters, catches and the Eon Flute.</small></span>
        <input type="checkbox" role="switch" aria-label="Sound effects" checked={sounds.enabled} onChange={event => sounds.toggle(event.target.checked)} /></label>
      <Volume label="Effects volume" value={sounds.effects} change={sounds.changeEffects} disabled={!sounds.enabled} />
    </section>
    <fieldset className="profile-section">
      <legend>Poké Ball colors</legend><p>Your colors also choose the ball used for Safari catches.</p>
      <div className="theme-options">{ballThemes.map(theme => <label className="theme-option" key={theme.id}>
        <input type="radio" name="ball-theme" value={theme.id} checked={ballTheme === theme.id} onChange={() => onThemeChange(theme.id)} />
        <img src={`${import.meta.env.BASE_URL}sprites/items/${theme.id}.png`} alt="" width={40} height={40} /><span>{theme.name}</span>
      </label>)}</div>
    </fieldset>
    <section className="profile-section" aria-labelledby="editor-preferences-title">
      <h3 id="editor-preferences-title">Editor assistance</h3>
      <label className="autocomplete-setting"><span><strong>SQL autocomplete</strong><small id="autocomplete-description">Suggest SQL keywords, table and column names, and phrases like LEFT JOIN as you type.</small></span>
        <input type="checkbox" role="switch" aria-label="SQL autocomplete" aria-describedby="autocomplete-description" checked={autocomplete} onChange={event => onAutocompleteChange(event.target.checked)} />
      </label><p>When enabled, use ↑ / ↓ to choose, Enter to accept, and Escape to dismiss. Ctrl+Space opens suggestions.</p>
    </section>
    <section className="profile-section" aria-labelledby="safari-preferences-title">
      <h3 id="safari-preferences-title">Safari encounters</h3>
      <label className="safari-limit-setting" htmlFor="safari-flee-after">Chances before fleeing</label>
      <select id="safari-flee-after" value={safariFleeAfter ?? "unlimited"} aria-describedby="safari-flee-description" onChange={event => onSafariFleeAfterChange(event.target.value === "unlimited" ? null : event.target.value === "5" ? 5 : 8)}>
        <option value="unlimited">Unlimited — relaxed practice</option><option value="5">5 incorrect answers</option><option value="8">8 incorrect answers</option>
      </select><p id="safari-flee-description">Choose a limit to let Pokémon flee. Hints, SQL errors and stopped queries keep your chances. Changes apply to your next encounter; the current encounter keeps its original limit.</p>
    </section>
    <section className="profile-section" aria-labelledby="app-updates-title">
      <h3 id="app-updates-title">App updates</h3><p>PokéSQL {version}</p>
      <p>On Windows, run the newest setup over your current installation. Your profile, PC Boxes and saved SQL stay on this device.</p>
      <p>Installed copies check automatically when a newer public release is available. Portable copies need the latest portable download.</p>
    </section>
    <OfflineDownloads />
  </PersonalizationPage>;
}
