import { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { BusinessLocation } from '@fe/domain';
import type { PlaceAutocompleteSuggestion } from '@fe/domain';
import { useBusinessLocations, useCreateBusinessLocation } from '../../hooks/useBusinessLocations';
import { usePlaceSearch } from '../../hooks/usePlaceSearch';
import { usePlaceDetails } from '../../hooks/usePlaceDetails';
import { LocationAssignmentsSection } from '../business-location/LocationAssignmentsSection';
import { ConfirmLocationBanner } from '../business-location/ConfirmLocationBanner';
import { DEFAULT_TIMEZONE } from '../booking/businessToday';
import { listTimezones } from './timezones';
import { isOwnerRequiredError } from './ownerRequiredError';
import styles from './LocationSection.module.css';

interface Props {
  businessId: string;
  /** Only an OWNER of the business or an ADMIN may create, confirm or edit locations. */
  canManage: boolean;
}

export function LocationSection({ businessId, canManage }: Props) {
  const { t } = useTranslation();
  const { data: locations = [] } = useBusinessLocations(businessId);
  const { mutateAsync: createLocation, isPending, error } = useCreateBusinessLocation(businessId);

  const [activeLocationId, setActiveLocationId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  // Place search
  const [query, setQuery] = useState('');
  const [sessionToken, setSessionToken] = useState(() => crypto.randomUUID());
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);

  // User-provided
  const [locationName, setLocationName] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [timezone, setTimezone] = useState(DEFAULT_TIMEZONE);
  const [email, setEmail] = useState('');

  // Pre-filled from place (user can override)
  const [phone, setPhone] = useState('');
  const [website, setWebsite] = useState('');

  const { data: suggestions = [], isFetching: isSearching } = usePlaceSearch(query, sessionToken);
  const { data: placeDetails, isLoading: isLoadingDetails } = usePlaceDetails(
    selectedPlaceId,
    sessionToken,
  );

  useEffect(() => {
    if (placeDetails) {
      setPhone(placeDetails.phone ?? '');
      setWebsite(placeDetails.website ?? '');
    }
  }, [placeDetails]);

  const timezones = useMemo(() => listTimezones(), []);
  const timezoneValid = !timezone.trim() || timezones.includes(timezone.trim());

  const canSubmit =
    timezoneValid &&
    !!locationName.trim() &&
    !!placeDetails &&
    placeDetails.latitude != null &&
    placeDetails.longitude != null;

  const handleSelectSuggestion = (placeId: string) => {
    setSelectedPlaceId(placeId);
    setQuery('');
  };

  const handleChangePlace = () => {
    setSelectedPlaceId(null);
    setPhone('');
    setWebsite('');
    setSessionToken(crypto.randomUUID());
  };

  const handleCancel = () => {
    setShowForm(false);
    setQuery('');
    setSelectedPlaceId(null);
    setSessionToken(crypto.randomUUID());
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = locationName.trim();
    if (!trimmedName) return;
    if (!placeDetails || placeDetails.latitude == null || placeDetails.longitude == null) return;
    if (!timezoneValid) return;

    await createLocation({
      name: trimmedName,
      addressLine1: placeDetails.addressLine1 ?? undefined,
      addressLine2: addressLine2.trim() || undefined,
      city: placeDetails.city ?? undefined,
      postalCode: placeDetails.postalCode ?? undefined,
      countryCode: placeDetails.countryCode ?? undefined,
      latitude: placeDetails.latitude,
      longitude: placeDetails.longitude,
      timezone: timezone.trim() || DEFAULT_TIMEZONE,
      phone: phone.trim() || undefined,
      email: email.trim() || undefined,
      website: website.trim() || undefined,
      googlePlaceId: placeDetails.placeId,
      googleMapsUrl: placeDetails.googleMapsUrl ?? undefined,
    });

    setLocationName('');
    setAddressLine2('');
    setTimezone(DEFAULT_TIMEZONE);
    setEmail('');
    setPhone('');
    setWebsite('');
    setQuery('');
    setSelectedPlaceId(null);
    setSessionToken(crypto.randomUUID());
    setShowForm(false);
  };

  return (
    <section className={styles.section}>
      <div className={styles.sectionHead}>
        <h2 className={styles.sectionTitle}>{t('locationSection.title')}</h2>
        <span className={styles.sectionMeta}>
          {t('locationSection.total', { count: locations.length })}
        </span>
      </div>

      <div className={styles.list}>
        {locations.length === 0 && (
          <div className={styles.empty}>{t('locationSection.noLocations')}</div>
        )}
        {locations.map((loc: BusinessLocation) => (
          <div key={loc.id} className={styles.locationItem}>
            <div className={styles.row}>
              <div>
                <div className={styles.locationName}>{loc.name ?? loc.city ?? '—'}</div>
                {(loc.addressLine1 || loc.city) && (
                  <div className={styles.locationAddress}>
                    {[loc.addressLine1, loc.city, loc.postalCode].filter(Boolean).join(', ')}
                  </div>
                )}
              </div>
              <div className={styles.locationContacts}>
                {loc.phone && <span className={styles.contactItem}>{loc.phone}</span>}
                {loc.email && <span className={styles.contactItem}>{loc.email}</span>}
                {loc.website && <span className={styles.contactItem}>{loc.website}</span>}
              </div>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => setActiveLocationId(activeLocationId === loc.id ? null : loc.id)}
              >
                {activeLocationId === loc.id
                  ? t('locationSection.collapse')
                  : t('locationSection.manage')}
              </button>
            </div>
            {canManage && !loc.ownerConfirmed && (
              <ConfirmLocationBanner businessId={businessId} locationId={loc.id} />
            )}
            {activeLocationId === loc.id && (
              <LocationAssignmentsSection
                businessId={businessId}
                locationId={loc.id}
                canManage={canManage}
              />
            )}
          </div>
        ))}
      </div>

      {!canManage ? null : showForm ? (
        <div className={styles.addForm}>
          <div className={styles.addFormTitle}>{t('locationSection.addFormTitle')}</div>
          <form onSubmit={handleAdd}>
            <div className="form-field" style={{ marginBottom: 12 }}>
              <label className="form-label">{t('locationSection.placeSearchLabel')}</label>
              {selectedPlaceId ? (
                isLoadingDetails ? (
                  <div className={styles.placeLoading}>{t('locationSection.placeSearching')}</div>
                ) : placeDetails ? (
                  <>
                    <div className={styles.selectedPlace}>
                      <div className={styles.selectedPlaceInfo}>
                        {placeDetails.name && (
                          <span className={styles.selectedPlaceName}>{placeDetails.name}</span>
                        )}
                        {placeDetails.formattedAddress && (
                          <span className={styles.selectedPlaceAddress}>
                            {placeDetails.formattedAddress}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={handleChangePlace}
                      >
                        {t('locationSection.changePlace')}
                      </button>
                    </div>
                    {placeDetails.latitude == null && (
                      <div className={styles.error}>{t('locationSection.noCoordinates')}</div>
                    )}
                  </>
                ) : null
              ) : (
                <div className={styles.placeSearchWrapper}>
                  <input
                    className="form-input"
                    placeholder={t('locationSection.placeSearchPlaceholder')}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    autoFocus
                  />
                  {isSearching && query.length >= 2 && (
                    <div className={styles.searchHint}>{t('locationSection.placeSearching')}</div>
                  )}
                  {suggestions.length > 0 && (
                    <ul className={styles.suggestionList}>
                      {suggestions.map((s: PlaceAutocompleteSuggestion) => (
                        <li key={s.placeId}>
                          <button
                            type="button"
                            className={styles.suggestionButton}
                            onClick={() => handleSelectSuggestion(s.placeId)}
                          >
                            <span className={styles.suggestionName}>{s.displayName}</span>
                            {s.address && (
                              <span className={styles.suggestionAddress}>{s.address}</span>
                            )}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <div className={styles.formGrid}>
              <div className="form-field">
                <label className="form-label">{t('locationSection.nameLabel')}</label>
                <input
                  className="form-input"
                  placeholder={t('locationSection.namePlaceholder')}
                  value={locationName}
                  onChange={(e) => setLocationName(e.target.value)}
                  required
                />
                {!locationName.trim() && (
                  <div className={styles.error}>{t('locationSection.nameRequired')}</div>
                )}
              </div>
              <div className="form-field">
                <label className="form-label">{t('locationSection.addressLine2Label')}</label>
                <input
                  className="form-input"
                  placeholder={t('locationSection.addressLine2Placeholder')}
                  value={addressLine2}
                  onChange={(e) => setAddressLine2(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label className="form-label" htmlFor="location-timezone">
                  {t('locationSection.timezoneLabel')}
                </label>
                <input
                  id="location-timezone"
                  className="form-input"
                  list="location-timezone-options"
                  autoComplete="off"
                  placeholder={t('locationSection.timezonePlaceholder')}
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                />
                <datalist id="location-timezone-options">
                  {timezones.map((z) => (
                    <option key={z} value={z} />
                  ))}
                </datalist>
                {!timezoneValid && (
                  <div className={styles.error}>{t('locationSection.timezoneInvalid')}</div>
                )}
              </div>
              <div className="form-field">
                <label className="form-label">{t('locationSection.emailLabel')}</label>
                <input
                  className="form-input"
                  placeholder={t('locationSection.emailPlaceholder')}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label className="form-label">{t('locationSection.phoneLabel')}</label>
                <input
                  className="form-input"
                  placeholder={t('locationSection.phonePlaceholder')}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label className="form-label">{t('locationSection.websiteLabel')}</label>
                <input
                  className="form-input"
                  placeholder={t('locationSection.websitePlaceholder')}
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                />
              </div>
            </div>
            <div className={styles.formActions}>
              <button
                type="submit"
                className="btn btn-secondary"
                disabled={isPending || !canSubmit}
              >
                {isPending ? t('locationSection.saving') : t('locationSection.addButton')}
              </button>
              <button type="button" className="btn btn-ghost" onClick={handleCancel}>
                {t('locationSection.cancel')}
              </button>
            </div>
          </form>
          {error && (
            <div className={styles.error} role="alert">
              {isOwnerRequiredError(error)
                ? t('businessOwnerRequired.message')
                : error instanceof Error
                  ? error.message
                  : t('locationSection.errorAdd')}
            </div>
          )}
        </div>
      ) : (
        <button
          className="btn btn-ghost btn-sm"
          style={{ marginTop: 12 }}
          onClick={() => setShowForm(true)}
        >
          {t('locationSection.addButton')}
        </button>
      )}
    </section>
  );
}
