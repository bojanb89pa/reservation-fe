import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useBusiness, useActivateBusiness, useRejectBusiness } from '../../hooks/useBusinesses';
import { useIsAdmin } from '../../hooks/useAuth';
import { useResources, useCreateResource } from '../../hooks/useResources';
import {
  useAvailabilityRules,
  useCreateAvailabilityRule,
  useDeleteAvailabilityRule,
} from '../../hooks/useAvailabilityRules';
import { ErrorState } from '../../components/ErrorState';
import { AvailabilityRuleRow } from '../../components/dashboard/AvailabilityRuleRow';
import { MemberSection } from '../../components/dashboard/MemberSection';
import { LocationSection } from '../../components/dashboard/LocationSection';
import { BusinessCategorySection } from '../../components/dashboard/BusinessCategorySection';
import { BusinessImageSection } from '../../components/dashboard/BusinessImageSection';
import { OverlappingPendingSection } from '../../components/dashboard/OverlappingPendingSection';
import { CancellationDeadlineSection } from '../../components/dashboard/CancellationDeadlineSection';
import { ServiceSection } from '../../components/business-service/ServiceSection';
import { ResourceEditForm } from '../../components/dashboard/ResourceEditForm';
import { ResourceNotificationEmailField } from '../../components/dashboard/ResourceNotificationEmailField';
import { isOwnerRequiredError } from '../../components/dashboard/ownerRequiredError';
import { useCanManageBusiness } from '../../hooks/useBusinessMembers';
import type { ResourceType, DayOfWeek } from '@fe/domain';
import { DAYS_ORDERED, DAY_LABELS, ResourceErrorCode } from '@fe/domain';
import styles from './DashboardBusinessPage.module.css';

const RESOURCE_TYPES: ResourceType[] = [
  'EMPLOYEE',
  'ROOM',
  'APARTMENT',
  'TABLE',
  'COURT',
  'VEHICLE',
];

export function DashboardBusinessPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useTranslation();
  const isAdmin = useIsAdmin();
  // Mutations of the business and its parts: OWNER of this business or ADMIN (never EMPLOYEE).
  const canManage = useCanManageBusiness(id);
  const {
    data: business,
    isLoading: bLoading,
    isError: bError,
    refetch: refetchBusiness,
    isRefetching: refetchingBusiness,
  } = useBusiness(id!);
  const { mutateAsync: activateBusiness, isPending: activating } = useActivateBusiness(id!);
  const { mutateAsync: rejectBusiness, isPending: rejecting } = useRejectBusiness(id!);
  const { data: resourcesPage } = useResources(id!);
  const resources = resourcesPage?.content ?? [];

  const [resourceName, setResourceName] = useState('');
  const [resourceType, setResourceType] = useState<ResourceType>('EMPLOYEE');
  const [resourceEmail, setResourceEmail] = useState('');
  const [resourceError, setResourceError] = useState<string | null>(null);
  const [editingResourceId, setEditingResourceId] = useState<string | null>(null);
  const { mutateAsync: createResource, isPending: creatingResource } = useCreateResource(id!);

  const [activeResourceId, setActiveResourceId] = useState<string | null>(null);
  const { data: rules } = useAvailabilityRules(activeResourceId ?? '');
  const { mutateAsync: createRule, isPending: creatingRule } = useCreateAvailabilityRule(
    activeResourceId ?? '',
  );
  const { mutateAsync: deleteRule, isPending: deletingRule } = useDeleteAvailabilityRule(
    activeResourceId ?? '',
  );

  const [ruleDay, setRuleDay] = useState<DayOfWeek>('MONDAY');
  const [ruleStart, setRuleStart] = useState('09:00');
  const [ruleEnd, setRuleEnd] = useState('17:00');

  const handleAddResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resourceName.trim()) return;
    setResourceError(null);
    try {
      await createResource({
        name: resourceName.trim(),
        type: resourceType,
        notificationEmail: resourceEmail.trim() || null,
      });
      setResourceName('');
      setResourceEmail('');
    } catch (err: unknown) {
      const invalid =
        err instanceof Error && err.message.includes(ResourceErrorCode.NOTIFICATION_EMAIL_INVALID);
      setResourceError(
        isOwnerRequiredError(err)
          ? t('businessOwnerRequired.message')
          : invalid
            ? t('dashboardBusiness.notificationEmailInvalid')
            : t('dashboardBusiness.resourceSaveError'),
      );
    }
  };

  const handleAddRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeResourceId) return;
    await createRule({ dayOfWeek: ruleDay, startTime: ruleStart, endTime: ruleEnd });
  };

  if (bLoading)
    return (
      <div className="page-loading">
        <div className="spinner" />
      </div>
    );
  if (bError)
    return (
      <ErrorState
        message={t('dashboardBusiness.loadError')}
        onRetry={refetchBusiness}
        isRetrying={refetchingBusiness}
      />
    );
  if (!business) return <div className="error-box">{t('dashboardBusiness.notFound')}</div>;

  return (
    <div>
      <div className={styles.topbar}>
        <div>
          <Link to="/dashboard/businesses" className={styles.breadcrumb}>
            {t('dashboardBusiness.backToBusinesses')}
          </Link>
          <h1 className={styles.pageTitle}>{business.name}</h1>
        </div>
      </div>

      {isAdmin && business.status === 'PENDING' && (
        <div className={styles.adminPanel}>
          <span className={styles.adminPanelLabel}>{t('dashboardBusiness.pendingApproval')}</span>
          <div className={styles.adminPanelActions}>
            <button
              className="btn btn-secondary"
              onClick={() => activateBusiness()}
              disabled={activating || rejecting}
            >
              {activating ? t('dashboardBusiness.activating') : t('dashboardBusiness.activate')}
            </button>
            <button
              className="btn btn-ghost"
              onClick={() => rejectBusiness()}
              disabled={activating || rejecting}
            >
              {rejecting ? t('dashboardBusiness.rejecting') : t('dashboardBusiness.reject')}
            </button>
          </div>
        </div>
      )}

      <section className={styles.section}>
        <div className={styles.sectionHead}>
          <h2 className={styles.sectionTitle}>{t('dashboardBusiness.resources')}</h2>
          <span className={styles.sectionMeta}>
            {t('dashboardBusiness.total', { count: resources.length })}
          </span>
        </div>

        <div className={styles.reqList}>
          {resources.map((r) => (
            <div key={r.id}>
              <div className={styles.reqRow}>
                <div className={styles.reqMeta}>
                  <span className={styles.reqName}>{r.name}</span>
                  <span className={styles.reqSub}>{r.type}</span>
                </div>
                {canManage && (
                  <button
                    className="btn btn-ghost btn-sm"
                    aria-label={`${t('dashboardBusiness.editResource')} ${r.name}`}
                    onClick={() => setEditingResourceId(r.id === editingResourceId ? null : r.id)}
                  >
                    {t('dashboardBusiness.editResource')}
                  </button>
                )}
                <button
                  className={[
                    'btn btn-ghost btn-sm',
                    activeResourceId === r.id ? styles.activeBtn : '',
                  ].join(' ')}
                  onClick={() => setActiveResourceId(r.id === activeResourceId ? null : r.id)}
                >
                  {activeResourceId === r.id
                    ? t('dashboardBusiness.hideRules')
                    : t('dashboardBusiness.availabilityRules')}
                </button>
              </div>
              {canManage && editingResourceId === r.id && (
                <ResourceEditForm
                  businessId={id!}
                  resource={r}
                  onDone={() => setEditingResourceId(null)}
                />
              )}
            </div>
          ))}
        </div>

        {canManage && (
          <form onSubmit={handleAddResource} className={styles.addForm}>
            <select
              className="form-input"
              value={resourceType}
              onChange={(e) => setResourceType(e.target.value as ResourceType)}
            >
              {RESOURCE_TYPES.map((type) => (
                <option key={type} value={type}>
                  {t(`resourceType.${type}`)}
                </option>
              ))}
            </select>
            <input
              className="form-input"
              placeholder={t('dashboardBusiness.resourceNamePlaceholder')}
              value={resourceName}
              onChange={(e) => setResourceName(e.target.value)}
            />
            <ResourceNotificationEmailField
              businessId={id!}
              value={resourceEmail}
              onChange={setResourceEmail}
              errorMessage={resourceError}
            />
            <button type="submit" className="btn btn-secondary" disabled={creatingResource}>
              {t('dashboardBusiness.addResource')}
            </button>
          </form>
        )}
      </section>

      <BusinessImageSection business={business} canManage={canManage} />
      <OverlappingPendingSection business={business} />
      <CancellationDeadlineSection business={business} />
      <BusinessCategorySection business={business} canManage={canManage} />
      <ServiceSection businessId={id!} canManage={canManage} />
      <LocationSection businessId={id!} canManage={canManage} />
      <MemberSection
        businessId={id!}
        role="OWNER"
        title={t('dashboardBusiness.owners')}
        canManage={canManage}
      />
      <MemberSection
        businessId={id!}
        role="EMPLOYEE"
        title={t('dashboardBusiness.employees')}
        canManage={canManage}
      />

      {activeResourceId && (
        <section className={styles.section}>
          <div className={styles.sectionHead}>
            <h2 className={styles.sectionTitle}>{t('dashboardBusiness.availabilityRules')}</h2>
            <span className={styles.sectionMeta}>{t('dashboardBusiness.recurringWeekly')}</span>
          </div>

          <div className={styles.reqList}>
            {rules?.length === 0 && (
              <div
                style={{
                  padding: '14px 20px',
                  color: 'var(--ink-500)',
                  fontSize: 'var(--text-sm)',
                }}
              >
                {t('dashboardBusiness.noRulesYet')}
              </div>
            )}
            {rules?.map((rule) => (
              <AvailabilityRuleRow
                key={rule.id}
                rule={rule}
                onDelete={(ruleId) => deleteRule(ruleId)}
                isDeleting={deletingRule}
                canManage={canManage}
              />
            ))}
          </div>

          {canManage && (
            <form onSubmit={handleAddRule} className={styles.addForm}>
              <select
                className="form-input"
                value={ruleDay}
                onChange={(e) => setRuleDay(e.target.value as DayOfWeek)}
              >
                {DAYS_ORDERED.map((d) => (
                  <option key={d} value={d}>
                    {DAY_LABELS[d]}
                  </option>
                ))}
              </select>
              <input
                type="time"
                className="form-input"
                value={ruleStart}
                onChange={(e) => setRuleStart(e.target.value)}
              />
              <span
                style={{ alignSelf: 'center', color: 'var(--ink-500)', fontSize: 'var(--text-sm)' }}
              >
                {t('dashboardBusiness.to')}
              </span>
              <input
                type="time"
                className="form-input"
                value={ruleEnd}
                onChange={(e) => setRuleEnd(e.target.value)}
              />
              <button type="submit" className="btn btn-secondary" disabled={creatingRule}>
                {t('dashboardBusiness.addRule')}
              </button>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
