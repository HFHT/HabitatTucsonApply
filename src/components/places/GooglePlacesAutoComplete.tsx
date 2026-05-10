
import { useEffect, useRef, useState, type JSX } from 'react';
import { Box, Input, Text } from '@mantine/core';
import type { PrimaryAddress } from '../../types/user';
import { loadGoogleMaps } from './lib/googleMapsLoader';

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
        await loadGoogleMaps({
          key: import.meta.env.VITE_GOOGLE_MAPS_API_KEY,
          v: 'weekly',
          loading: 'async',
        });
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