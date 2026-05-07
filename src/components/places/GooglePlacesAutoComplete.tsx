import { useEffect, useRef, useState, type JSX } from 'react';
import { Box, Input, Text } from '@mantine/core';
import type { PrimaryAddress } from '../../types/user';

declare global {
  interface Window {
    google?: typeof google;
  }
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace JSX {
    interface IntrinsicElements {
      'gmp-place-autocomplete': React.DetailedHTMLProps<
        React.HTMLAttributes<HTMLElement>,
        HTMLElement
      >;
    }
  }
}

let mapsLoader: Promise<void> | null = null;

/**
 * Lazily loads the Google Maps JavaScript API (Places library).
 *
 * @param {string} apiKey - The Google Maps API key.
 * @returns {Promise<void>} Resolves once the API script is loaded.
 */
function loadGoogleMaps(apiKey: string): Promise<void> {
  if (window.google?.maps) return Promise.resolve();
  if (mapsLoader) return mapsLoader;
  mapsLoader = new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&v=weekly&libraries=places&loading=async`;
    s.async = true;
    s.defer = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Failed to load Google Maps.'));
    document.head.appendChild(s);
  });
  return mapsLoader;
}

/**
 * Props for {@link GooglePlaceAutocomplete}.
 */
export interface GooglePlaceAutocompleteProps {
  value: PrimaryAddress | null;
  onChange: (place: PrimaryAddress | null) => void;
  label?: string;
  required?: boolean;
}

/**
 * Mantine-styled wrapper around Google's new `PlaceAutocompleteElement`.
 *
 * Captures a {@link PrimaryAddress} payload that mirrors the relevant
 * fields of a `google.maps.places.Place`.
 *
 * @param {GooglePlaceAutocompleteProps} props - Component props.
 * @returns {JSX.Element} The rendered autocomplete control.
 */
export function GooglePlaceAutocomplete({
  value,
  onChange,
  label = 'Address',
  required,
}: GooglePlaceAutocompleteProps): JSX.Element {
  const containerRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let element: HTMLElement | null = null;

    const init = async (): Promise<void> => {
      try {
        await loadGoogleMaps(import.meta.env.VITE_GOOGLE_MAPS_API_KEY);
        if (cancelled) return;

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const places: any = await google.maps.importLibrary('places');
        const { PlaceAutocompleteElement } = places;

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        element = new PlaceAutocompleteElement() as any;
        element!.style.width = '100%';
        if (value?.formattedAddress) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (element as any).value = value.formattedAddress;
        }

        element!.addEventListener('gmp-select', async (event: Event) => {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const ev = event as any;
          const place = ev.placePrediction.toPlace();
          await place.fetchFields({
            fields: [
              'id',
              'formattedAddress',
              'displayName',
              'location',
              'addressComponents',
            ],
          });

          const next: PrimaryAddress = {
            placeId: place.id,
            formattedAddress: place.formattedAddress,
            displayName: place.displayName,
            location: place.location
              ? { lat: place.location.lat(), lng: place.location.lng() }
              : undefined,
            addressComponents: place.addressComponents?.map(
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              (c: any) => ({
                longText: c.longText,
                shortText: c.shortText,
                types: c.types,
              })
            ),
          };
          onChange(next);
        });

        containerRef.current?.appendChild(element!);
        setReady(true);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to load Places.');
      }
    };

    init();
    return () => {
      cancelled = true;
      element?.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Input.Wrapper label={label} required={required} error={error}>
      <Box ref={containerRef} mt={4} />
      {!ready && !error && (
        <Text size="xs" c="dimmed" mt={4}>
          Loading address suggestions…
        </Text>
      )}
      {value?.formattedAddress && (
        <Text size="xs" c="dimmed" mt={4}>
          Selected: {value.formattedAddress}
        </Text>
      )}
    </Input.Wrapper>
  );
}