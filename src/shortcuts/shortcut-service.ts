/**
 * ShortcutService — centralised keyboard binding manager.
 *
 * Every shortcut resolves to a CommandId. Dispatch is delegated to
 * the CommandRegistry, so the shortcut manager itself contains zero
 * behavioural logic.
 *
 * Conflict detection happens at registration time. Browser-reserved
 * chords are flagged and the registrant may opt-in to override.
 */

import { asCommandId, asEventName } from '../core/ids';
import type { PluginId } from '../core/ids';
import type { EventBus } from '../core/event-bus';
import type { Logger } from '../core/logger';
import { asChord } from './types';
import type {
  Chord,
  Modifier,
  ShortcutError,
  ShortcutEventMap,
  ShortcutListener,
  ShortcutParts,
  ShortcutRecord,
  ShortcutRegisterResult,
  ShortcutRegistration,
  ShortcutScope,
  ShortcutService,
  ShortcutServiceOptions,
} from './types';

/** Default browser-reserved chords. Mac-specific. */
const DEFAULT_RESERVED: ReadonlyArray<Chord> = [
  asChord('mod+l'),
  asChord('mod+t'),
  asChord('mod+w'),
  asChord('mod+n'),
  asChord('mod+r'),
  asChord('mod+shift+r'),
];

const VALID_MODIFIER_KEYS = new Set([
  'mod',
  'ctrl',
  'control',
  'shift',
  'alt',
  'option',
  'meta',
  'cmd',
  'command',
]);

/**
 * Map a Modifier alias to its canonical token. `Mod` is a special
 * alias that resolves to `Ctrl` on Win/Linux and `Meta` on macOS.
 */
function canonicaliseModifier(
  token: string,
  platform: 'mac' | 'other',
): Modifier | null {
  const lower = token.toLowerCase();
  if (lower === 'mod') {
    return platform === 'mac' ? 'Meta' : 'Ctrl';
  }
  if (lower === 'ctrl' || lower === 'control') return 'Ctrl';
  if (lower === 'shift') return 'Shift';
  if (lower === 'alt' || lower === 'option') return 'Alt';
  if (lower === 'meta' || lower === 'cmd' || lower === 'command') return 'Meta';
  return null;
}

function detectPlatform(): 'mac' | 'other' {
  if (typeof navigator === 'undefined') return 'other';
  return /Mac|iPod|iPhone|iPad/.test(navigator.platform) ? 'mac' : 'other';
}

function modifierRank(modifier: Modifier): number {
  switch (modifier) {
    case 'Ctrl':
      return 1;
    case 'Meta':
      return 1;
    case 'Alt':
      return 2;
    case 'Shift':
      return 3;
    case 'Mod':
      return 0;
  }
}

export class ShortcutServiceImpl implements ShortcutService {
  private readonly bus: EventBus<ShortcutEventMap>;
  private readonly logger: Logger;
  private readonly platform: 'mac' | 'other';
  private readonly reserved: ReadonlySet<Chord>;
  private readonly records = new Map<Chord, ShortcutRecord>();
  private readonly listeners = new Set<ShortcutListener>();
  private listenerInstalled = false;
  private readonly handler = (event: KeyboardEvent): void => this.onKeyDown(event);

  public constructor(options: ShortcutServiceOptions) {
    this.bus = options.bus;
    this.logger = options.logger;
    this.platform = detectPlatform();
    const reservedList = options.reservedChords ?? DEFAULT_RESERVED;
    this.reserved = new Set(reservedList.map((c) => this.normalise(c as string)));
  }

  // --------------------------------------------------------------------------
  // Registration
  // --------------------------------------------------------------------------

  public register(input: ShortcutRegistration): ShortcutRegisterResult {
    const chord = this.normalise(input.chord as string);
    const parts = this.partsFromChord(chord);
    if (!parts) {
      return {
        ok: false,
        error: { kind: 'invalid-chord', reason: `Cannot parse chord "${input.chord}"` },
      };
    }

    const commandId = asCommandId(input.commandId as unknown as string);

    // Conflict detection
    const existing = this.records.get(chord);
    if (existing) {
      this.bus.publish(
        asEventName('shortcut:conflict-detected'),
        chord,
        existing,
        {
          ...existing,
          commandId,
          owner: input.owner,
          registeredAt: Date.now(),
          scope: input.scope ?? existing.scope,
          description: input.description ?? existing.description,
          allowInInputs: input.allowInInputs ?? existing.allowInInputs,
        },
      );
      return {
        ok: false,
        error: {
          kind: 'conflict',
          chord,
          existing,
          severity: 'duplicate',
        },
      };
    }
    if (this.reserved.has(chord)) {
      this.logger.warning(
        `Chord "${chord}" is browser-reserved — registering anyway because explicit override is allowed.`,
      );
    }

    const record: ShortcutRecord = {
      chord,
      parts,
      commandId,
      owner: input.owner,
      scope: input.scope ?? 'global',
      ...(input.description ? { description: input.description } : {}),
      ...(input.allowInInputs ? { allowInInputs: true } : {}),
      registeredAt: Date.now(),
    };
    this.records.set(chord, record);
    this.notifyListeners();
    this.bus.publish(asEventName('shortcut:registered'), record);
    this.logger.debug(`Shortcut registered: ${chord} → ${commandId}.`);
    this.ensureListener();
    return { ok: true, record };
  }

  public unregister(chord: Chord): ShortcutError | undefined {
    const key = this.normalise(chord as string);
    if (!this.records.delete(key)) {
      return { kind: 'not-found', chord: key };
    }
    this.notifyListeners();
    this.bus.publish(asEventName('shortcut:unregistered'), key);
    if (this.records.size === 0) {
      this.removeListener();
    }
    return undefined;
  }

  public unregisterByOwner(owner: PluginId | 'argus.shell'): number {
    let count = 0;
    for (const [chord, record] of Array.from(this.records.entries())) {
      if (record.owner === owner) {
        this.records.delete(chord);
        count += 1;
        this.bus.publish(asEventName('shortcut:unregistered'), chord);
      }
    }
    if (count > 0) {
      this.notifyListeners();
      if (this.records.size === 0) {
        this.removeListener();
      }
    }
    return count;
  }

  // --------------------------------------------------------------------------
  // Discovery
  // --------------------------------------------------------------------------

  public list(): ReadonlyArray<ShortcutRecord> {
    return Array.from(this.records.values()).sort((a, b) =>
      a.chord.localeCompare(b.chord),
    );
  }

  public listByOwner(owner: PluginId | 'argus.shell'): ReadonlyArray<ShortcutRecord> {
    return this.list().filter((record) => record.owner === owner);
  }

  public get(chord: Chord): ShortcutRecord | undefined {
    return this.records.get(this.normalise(chord as string));
  }

  public detectConflicts(
    parts: ShortcutParts,
    owner: PluginId | 'argus.shell',
  ): ReadonlyArray<ShortcutRecord> {
    const target = this.chordFromParts(parts);
    const existing = this.records.get(target);
    if (!existing) return [];
    if (existing.owner === owner) return [];
    return [existing];
  }

  public format(chord: Chord): string {
    const parts = this.partsFromChord(this.normalise(chord as string));
    if (!parts) return chord;
    const labels = parts.modifiers.map((mod) => {
      if (mod === 'Mod') return this.platform === 'mac' ? '⌘' : 'Ctrl';
      if (mod === 'Ctrl') return this.platform === 'mac' ? '⌃' : 'Ctrl';
      if (mod === 'Shift') return this.platform === 'mac' ? '⇧' : 'Shift';
      if (mod === 'Alt') return this.platform === 'mac' ? '⌥' : 'Alt';
      return this.platform === 'mac' ? '⌘' : 'Win';
    });
    return [...labels, parts.key.toUpperCase()].join(this.platform === 'mac' ? '' : '+');
  }

  public normalise(raw: string): Chord {
    const tokens = raw
      .split('+')
      .map((token) => token.trim())
      .filter((token) => token.length > 0);
    if (tokens.length === 0) return asChord('');
    const modifiers = new Set<Modifier>();
    let key: string | undefined;
    for (const token of tokens) {
      const lower = token.toLowerCase();
      if (VALID_MODIFIER_KEYS.has(lower)) {
        const canonical = canonicaliseModifier(lower, this.platform);
        if (canonical) modifiers.add(canonical);
      } else if (!key) {
        key = lower;
      }
    }
    if (!key) return asChord('');
    const mods = Array.from(modifiers).sort((a, b) => modifierRank(a) - modifierRank(b));
    return asChord([...mods, key].join('+'));
  }

  public subscribe(listener: ShortcutListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  // --------------------------------------------------------------------------
  // Internals
  // --------------------------------------------------------------------------

  private chordFromParts(parts: ShortcutParts): Chord {
    const mods = Array.from(parts.modifiers).sort(
      (a, b) => modifierRank(a) - modifierRank(b),
    );
    return asChord([...mods, parts.key.toLowerCase()].join('+'));
  }

  private partsFromChord(chord: Chord): ShortcutParts | null {
    if (!chord) return null;
    const tokens = (chord as string).split('+');
    if (tokens.length === 0) return null;
    const modifiers = new Set<Modifier>();
    let key: string | undefined;
    for (const token of tokens) {
      if (!token) return null;
      const canonical = canonicaliseModifier(token, this.platform);
      if (canonical) {
        modifiers.add(canonical);
      } else if (!key) {
        key = token;
      } else {
        return null;
      }
    }
    if (!key) return null;
    return {
      modifiers: Array.from(modifiers),
      key,
    };
  }

  private ensureListener(): void {
    if (this.listenerInstalled || typeof window === 'undefined') return;
    window.addEventListener('keydown', this.handler, { capture: true });
    this.listenerInstalled = true;
  }

  private removeListener(): void {
    if (!this.listenerInstalled || typeof window === 'undefined') return;
    window.removeEventListener('keydown', this.handler, { capture: true });
    this.listenerInstalled = false;
  }

  private onKeyDown(event: KeyboardEvent): void {
    const inFormField = this.isInFormField(event.target);
    const record = this.findMatch(event, inFormField);
    if (!record) return;
    if (inFormField && !record.allowInInputs) return;
    event.preventDefault();
    event.stopPropagation();
    this.bus.publish(asEventName('shortcut:triggered'), record.chord, record.commandId);
  }

  private findMatch(event: KeyboardEvent, _inFormField: boolean): ShortcutRecord | undefined {
    void _inFormField;
    const parts = this.partsFromEvent(event);
    if (!parts) return undefined;
    const target = this.chordFromParts(parts);
    return this.records.get(target);
  }

  private partsFromEvent(event: KeyboardEvent): ShortcutParts | null {
    const modifiers: Modifier[] = [];
    if (event.ctrlKey) modifiers.push('Ctrl');
    if (event.metaKey) modifiers.push('Meta');
    if (event.altKey) modifiers.push('Alt');
    if (event.shiftKey) modifiers.push('Shift');
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key.toLowerCase();
    if (!key || key === 'control' || key === 'shift' || key === 'alt' || key === 'meta') {
      return null;
    }
    return { modifiers, key };
  }

  private isInFormField(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    if (target.isContentEditable) return true;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  }

  private notifyListeners(): void {
    const snapshot = this.list();
    for (const listener of Array.from(this.listeners)) {
      try {
        listener(snapshot);
      } catch {
        /* swallow */
      }
    }
  }
}

export function createShortcutService(
  options: ShortcutServiceOptions,
): ShortcutServiceImpl {
  return new ShortcutServiceImpl(options);
}

/** Helper exports. */
export type { ShortcutScope };