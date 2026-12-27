import {
  authAxiosClient,
  authenticatedAuthAxiosClient,
  resourceAxiosClient,
  publicResourceAxiosClient,
} from '@fe/infrastructure';
import {
  AuthApiRepository,
  BusinessApiRepository,
  BusinessMembershipApiRepository,
  BusinessCategoryApiRepository,
  BusinessServiceApiRepository,
  BusinessLocationApiRepository,
  BusinessLocationResourceApiRepository,
  BusinessLocationServiceApiRepository,
  NearbyBusinessApiRepository,
  ResourceApiRepository,
  ReservationApiRepository,
  ResourceAvailabilityRuleApiRepository,
  ResourceSlotApiRepository,
  AvailabilityBlockApiRepository,
  PlaceApiRepository,
  DiscoverySearchApiRepository,
  SearchSuggestionApiRepository,
  BusinessContactInfoApiRepository,
  FileApiRepository,
  UserApiRepository,
  ClientApplicationApiRepository,
  ClientApplicationIntegrationApiRepository,
  ClientApplicationConsentApiRepository,
  ClientApplicationWidgetApiRepository,
  McpClientConsentApiRepository,
  TokenExchangeApiRepository,
  ContactMessageApiRepository,
} from '@fe/infrastructure';
import {
  RegisterUseCaseImpl,
  GetMyBusinessesUseCaseImpl,
  GetAllBusinessesForAdminUseCaseImpl,
  SearchBusinessesUseCaseImpl,
  ActivateBusinessUseCaseImpl,
  RejectBusinessUseCaseImpl,
  GetBusinessUseCaseImpl,
  GetBusinessesByCategoryUseCaseImpl,
  SubmitBusinessUseCaseImpl,
  CreateBusinessByAdminUseCaseImpl,
  SearchNearbyBusinessesUseCaseImpl,
  AddBusinessMemberUseCaseImpl,
  RemoveBusinessMemberUseCaseImpl,
  ListBusinessMembersUseCaseImpl,
  NotifyBusinessMembershipUseCaseImpl,
  GetAllResourcesUseCaseImpl,
  CreateResourceUseCaseImpl,
  UpdateResourceUseCaseImpl,
  GetResourceSlotsUseCaseImpl,
  GetAvailabilityBlocksUseCaseImpl,
  CreateReservationUseCaseImpl,
  GetAllReservationsUseCaseImpl,
  GetReservationUseCaseImpl,
  ApproveReservationUseCaseImpl,
  RejectReservationUseCaseImpl,
  CancelReservationUseCaseImpl,
  DownloadReservationCalendarUseCaseImpl,
  DownloadPartnerReservationCalendarUseCaseImpl,
  GetAvailabilityRulesUseCaseImpl,
  CreateAvailabilityRuleUseCaseImpl,
  DeleteAvailabilityRuleUseCaseImpl,
  ListBusinessCategoriesUseCaseImpl,
  GetBusinessCategoryUseCaseImpl,
  CreateBusinessCategoryUseCaseImpl,
  UpdateBusinessCategoryUseCaseImpl,
  UpdateBusinessCategoryAppearanceUseCaseImpl,
  DeleteBusinessCategoryUseCaseImpl,
  SetBusinessCategoryUseCaseImpl,
  SetBusinessImageUseCaseImpl,
  RemoveBusinessImageUseCaseImpl,
  UpdateOverlappingPendingSettingUseCaseImpl,
  SetCancellationDeadlineUseCaseImpl,
  RemoveCancellationDeadlineUseCaseImpl,
  UploadFileUseCaseImpl,
  CreateBusinessServiceUseCaseImpl,
  ListBusinessServicesUseCaseImpl,
  UpdateBusinessServiceUseCaseImpl,
  DeleteBusinessServiceUseCaseImpl,
  CreateBusinessLocationUseCaseImpl,
  ListBusinessLocationsUseCaseImpl,
  GetBusinessLocationUseCaseImpl,
  UpdateLocationFromPlaceUseCaseImpl,
  ConfirmLocationUseCaseImpl,
  DiscoverySearchUseCaseImpl,
  GetSearchSuggestionsUseCaseImpl,
  SearchPlacesUseCaseImpl,
  GetPlaceDetailsUseCaseImpl,
  AddResourceToLocationUseCaseImpl,
  ListLocationResourcesUseCaseImpl,
  RemoveResourceFromLocationUseCaseImpl,
  AddServiceToLocationUseCaseImpl,
  ListLocationServicesUseCaseImpl,
  RemoveServiceFromLocationUseCaseImpl,
  ListContactInfoUseCaseImpl,
  AddContactInfoUseCaseImpl,
  UpdateContactInfoUseCaseImpl,
  RemoveContactInfoUseCaseImpl,
  UpdateOwnProfileUseCaseImpl,
  SetProfilePictureUseCaseImpl,
  DeleteProfilePictureUseCaseImpl,
  GetUsersByIdsUseCaseImpl,
  SearchUsersUseCaseImpl,
  SearchUsersForAdminUseCaseImpl,
  GetUserByIdForAdminUseCaseImpl,
  CreateUserByAdminUseCaseImpl,
  UpdateUserByAdminUseCaseImpl,
  UpdateUserStatusUseCaseImpl,
  ResetUserPasswordUseCaseImpl,
  DeleteUserByAdminUseCaseImpl,
  RegisterClientApplicationUseCaseImpl,
  ListClientApplicationsUseCaseImpl,
  GetClientApplicationUseCaseImpl,
  SetClientApplicationEnabledUseCaseImpl,
  GetClientApplicationIntegrationUseCaseImpl,
  UpdateClientApplicationIntegrationUseCaseImpl,
  GetPublicClientApplicationIntegrationUseCaseImpl,
  ListMyClientApplicationConsentsUseCaseImpl,
  ApproveClientApplicationConsentUseCaseImpl,
  RevokeClientApplicationConsentUseCaseImpl,
  ListMyMcpClientConsentsUseCaseImpl,
  RevokeMcpClientConsentUseCaseImpl,
  GetWidgetConfigUseCaseImpl,
  ExchangeIdentityTokenUseCaseImpl,
  CreateClientApplicationReservationUseCaseImpl,
  SubmitContactMessageUseCaseImpl,
  ListContactMessagesForAdminUseCaseImpl,
  CountContactMessagesForAdminUseCaseImpl,
  GetContactMessageForAdminUseCaseImpl,
  UpdateContactMessageForAdminUseCaseImpl,
  SendContactReplyForAdminUseCaseImpl,
  ListContactRepliesForAdminUseCaseImpl,
} from '@fe/application';

// Re-export infrastructure primitives consumed only within this module's hooks/state.
// IMPORTANT: Only container/index.ts may import from @infrastructure.
// All other UI files that need these values must import from here.
export { env } from '@fe/infrastructure';
export { tokenStorage } from '@fe/infrastructure';
export { setLoginCookiesBeforeAuthRedirect } from '@fe/infrastructure';
export { AUTH_SESSION_EXPIRED_EVENT } from '@fe/infrastructure';

// ── Repositories ──────────────────────────────────────────────────────────────
export const authApiRepository = new AuthApiRepository(authAxiosClient);
const businessRepository = new BusinessApiRepository(resourceAxiosClient);
const businessCategoryRepository = new BusinessCategoryApiRepository(resourceAxiosClient);
// Membership add/remove/list live on resource-service; the post-add notification email is
// sent through auth-service, hence the second client.
const businessMembershipRepository = new BusinessMembershipApiRepository(
  resourceAxiosClient,
  authenticatedAuthAxiosClient,
);
const resourceRepository = new ResourceApiRepository(resourceAxiosClient);
const reservationRepository = new ReservationApiRepository(resourceAxiosClient);
const availabilityRuleRepository = new ResourceAvailabilityRuleApiRepository(resourceAxiosClient);
const resourceSlotRepository = new ResourceSlotApiRepository(resourceAxiosClient);
const availabilityBlockRepository = new AvailabilityBlockApiRepository(resourceAxiosClient);
const businessServiceRepository = new BusinessServiceApiRepository(resourceAxiosClient);
const businessLocationRepository = new BusinessLocationApiRepository(resourceAxiosClient);
const businessLocationResourceRepository = new BusinessLocationResourceApiRepository(
  resourceAxiosClient,
);
const businessLocationServiceRepository = new BusinessLocationServiceApiRepository(
  resourceAxiosClient,
);
const nearbyBusinessRepository = new NearbyBusinessApiRepository(resourceAxiosClient);
const placeRepository = new PlaceApiRepository(resourceAxiosClient);
const discoverySearchRepository = new DiscoverySearchApiRepository(resourceAxiosClient);
const searchSuggestionRepository = new SearchSuggestionApiRepository(resourceAxiosClient);
const businessContactInfoRepository = new BusinessContactInfoApiRepository(resourceAxiosClient);
// Multipart upload of a pending file — authenticated, the upload is bound to its uploader.
// Business-image uploads go through the resource-service host; profile-picture uploads
// route to the auth-service host, hence the second client.
const fileUploadRepository = new FileApiRepository(
  resourceAxiosClient,
  authenticatedAuthAxiosClient,
);
// Profile picture and batch user lookup live on the auth-service host, same as the upload above.
const userRepository = new UserApiRepository(authenticatedAuthAxiosClient);
const clientApplicationRepository = new ClientApplicationApiRepository(resourceAxiosClient);
// Integration config lives on auth-service: admin routes need the Bearer client, the public
// (owner-facing) route is unauthenticated.
const clientApplicationIntegrationRepository = new ClientApplicationIntegrationApiRepository(
  authenticatedAuthAxiosClient,
  authAxiosClient,
);
const clientApplicationConsentRepository = new ClientApplicationConsentApiRepository(
  resourceAxiosClient,
);
// MCP (CIMD) client consents live on auth-service and need the Bearer client.
const mcpClientConsentRepository = new McpClientConsentApiRepository(authenticatedAuthAxiosClient);
// Contact form (public POST /auth/contact) uses the plain auth client so a guest never gets
// redirected to login; the admin inbox routes need the Bearer client.
const contactMessageRepository = new ContactMessageApiRepository(
  authenticatedAuthAxiosClient,
  authAxiosClient,
);

// ── Use Cases ─────────────────────────────────────────────────────────────────
export const registerUseCase = new RegisterUseCaseImpl(authApiRepository);

export const getMyBusinessesUseCase = new GetMyBusinessesUseCaseImpl(businessRepository);
export const getAllBusinessesForAdminUseCase = new GetAllBusinessesForAdminUseCaseImpl(
  businessRepository,
);
export const searchBusinessesUseCase = new SearchBusinessesUseCaseImpl(businessRepository);
export const activateBusinessUseCase = new ActivateBusinessUseCaseImpl(businessRepository);
export const rejectBusinessUseCase = new RejectBusinessUseCaseImpl(businessRepository);
export const getBusinessUseCase = new GetBusinessUseCaseImpl(businessRepository);
export const getBusinessesByCategoryUseCase = new GetBusinessesByCategoryUseCaseImpl(
  businessRepository,
);
export const submitBusinessUseCase = new SubmitBusinessUseCaseImpl(businessRepository);
export const createBusinessByAdminUseCase = new CreateBusinessByAdminUseCaseImpl(
  businessRepository,
);
export const searchNearbyBusinessesUseCase = new SearchNearbyBusinessesUseCaseImpl(
  nearbyBusinessRepository,
);

export const listBusinessMembersUseCase = new ListBusinessMembersUseCaseImpl(
  businessMembershipRepository,
);
export const addBusinessMemberUseCase = new AddBusinessMemberUseCaseImpl(
  businessMembershipRepository,
);
export const removeBusinessMemberUseCase = new RemoveBusinessMemberUseCaseImpl(
  businessMembershipRepository,
);
export const notifyBusinessMembershipUseCase = new NotifyBusinessMembershipUseCaseImpl(
  businessMembershipRepository,
);

export const getAllResourcesUseCase = new GetAllResourcesUseCaseImpl(resourceRepository);
export const createResourceUseCase = new CreateResourceUseCaseImpl(resourceRepository);
export const updateResourceUseCase = new UpdateResourceUseCaseImpl(resourceRepository);
export const getResourceSlotsUseCase = new GetResourceSlotsUseCaseImpl(resourceSlotRepository);
export const getAvailabilityBlocksUseCase = new GetAvailabilityBlocksUseCaseImpl(
  availabilityBlockRepository,
);

export const createReservationUseCase = new CreateReservationUseCaseImpl(reservationRepository);
export const getAllReservationsUseCase = new GetAllReservationsUseCaseImpl(reservationRepository);
export const getReservationUseCase = new GetReservationUseCaseImpl(reservationRepository);
export const approveReservationUseCase = new ApproveReservationUseCaseImpl(reservationRepository);
export const rejectReservationUseCase = new RejectReservationUseCaseImpl(reservationRepository);
export const cancelReservationUseCase = new CancelReservationUseCaseImpl(reservationRepository);
export const downloadReservationCalendarUseCase = new DownloadReservationCalendarUseCaseImpl(
  reservationRepository,
);

export const getAvailabilityRulesUseCase = new GetAvailabilityRulesUseCaseImpl(
  availabilityRuleRepository,
);
export const createAvailabilityRuleUseCase = new CreateAvailabilityRuleUseCaseImpl(
  availabilityRuleRepository,
);
export const deleteAvailabilityRuleUseCase = new DeleteAvailabilityRuleUseCaseImpl(
  availabilityRuleRepository,
);

export const listBusinessCategoriesUseCase = new ListBusinessCategoriesUseCaseImpl(
  businessCategoryRepository,
);
export const getBusinessCategoryUseCase = new GetBusinessCategoryUseCaseImpl(
  businessCategoryRepository,
);
export const createBusinessCategoryUseCase = new CreateBusinessCategoryUseCaseImpl(
  businessCategoryRepository,
);
export const updateBusinessCategoryUseCase = new UpdateBusinessCategoryUseCaseImpl(
  businessCategoryRepository,
);
export const updateBusinessCategoryAppearanceUseCase =
  new UpdateBusinessCategoryAppearanceUseCaseImpl(businessCategoryRepository);
export const deleteBusinessCategoryUseCase = new DeleteBusinessCategoryUseCaseImpl(
  businessCategoryRepository,
);
export const setBusinessCategoryUseCase = new SetBusinessCategoryUseCaseImpl(businessRepository);

export const uploadFileUseCase = new UploadFileUseCaseImpl(fileUploadRepository);
export const setBusinessImageUseCase = new SetBusinessImageUseCaseImpl(businessRepository);
export const removeBusinessImageUseCase = new RemoveBusinessImageUseCaseImpl(businessRepository);
export const updateOverlappingPendingSettingUseCase =
  new UpdateOverlappingPendingSettingUseCaseImpl(businessRepository);
export const setCancellationDeadlineUseCase = new SetCancellationDeadlineUseCaseImpl(
  businessRepository,
);
export const removeCancellationDeadlineUseCase = new RemoveCancellationDeadlineUseCaseImpl(
  businessRepository,
);

export const createBusinessLocationUseCase = new CreateBusinessLocationUseCaseImpl(
  businessLocationRepository,
);
export const listBusinessLocationsUseCase = new ListBusinessLocationsUseCaseImpl(
  businessLocationRepository,
);
export const getBusinessLocationUseCase = new GetBusinessLocationUseCaseImpl(
  businessLocationRepository,
);
export const updateLocationFromPlaceUseCase = new UpdateLocationFromPlaceUseCaseImpl(
  businessLocationRepository,
);
export const confirmLocationUseCase = new ConfirmLocationUseCaseImpl(businessLocationRepository);

export const discoverySearchUseCase = new DiscoverySearchUseCaseImpl(discoverySearchRepository);

export const getSearchSuggestionsUseCase = new GetSearchSuggestionsUseCaseImpl(
  searchSuggestionRepository,
);

export const searchPlacesUseCase = new SearchPlacesUseCaseImpl(placeRepository);
export const getPlaceDetailsUseCase = new GetPlaceDetailsUseCaseImpl(placeRepository);

export const addResourceToLocationUseCase = new AddResourceToLocationUseCaseImpl(
  businessLocationResourceRepository,
);
export const listLocationResourcesUseCase = new ListLocationResourcesUseCaseImpl(
  businessLocationResourceRepository,
);
export const removeResourceFromLocationUseCase = new RemoveResourceFromLocationUseCaseImpl(
  businessLocationResourceRepository,
);

export const addServiceToLocationUseCase = new AddServiceToLocationUseCaseImpl(
  businessLocationServiceRepository,
);
export const listLocationServicesUseCase = new ListLocationServicesUseCaseImpl(
  businessLocationServiceRepository,
);
export const removeServiceFromLocationUseCase = new RemoveServiceFromLocationUseCaseImpl(
  businessLocationServiceRepository,
);

export const listBusinessServicesUseCase = new ListBusinessServicesUseCaseImpl(
  businessServiceRepository,
);
export const createBusinessServiceUseCase = new CreateBusinessServiceUseCaseImpl(
  businessServiceRepository,
);
export const updateBusinessServiceUseCase = new UpdateBusinessServiceUseCaseImpl(
  businessServiceRepository,
);
export const deleteBusinessServiceUseCase = new DeleteBusinessServiceUseCaseImpl(
  businessServiceRepository,
);

export const listContactInfoUseCase = new ListContactInfoUseCaseImpl(businessContactInfoRepository);
export const addContactInfoUseCase = new AddContactInfoUseCaseImpl(businessContactInfoRepository);
export const updateContactInfoUseCase = new UpdateContactInfoUseCaseImpl(
  businessContactInfoRepository,
);
export const removeContactInfoUseCase = new RemoveContactInfoUseCaseImpl(
  businessContactInfoRepository,
);

export const updateOwnProfileUseCase = new UpdateOwnProfileUseCaseImpl(userRepository);
export const setProfilePictureUseCase = new SetProfilePictureUseCaseImpl(userRepository);
export const deleteProfilePictureUseCase = new DeleteProfilePictureUseCaseImpl(userRepository);
export const getUsersByIdsUseCase = new GetUsersByIdsUseCaseImpl(userRepository);
export const searchUsersUseCase = new SearchUsersUseCaseImpl(userRepository);

export const searchUsersForAdminUseCase = new SearchUsersForAdminUseCaseImpl(userRepository);
export const getUserByIdForAdminUseCase = new GetUserByIdForAdminUseCaseImpl(userRepository);
export const createUserByAdminUseCase = new CreateUserByAdminUseCaseImpl(userRepository);
export const updateUserByAdminUseCase = new UpdateUserByAdminUseCaseImpl(userRepository);
export const updateUserStatusUseCase = new UpdateUserStatusUseCaseImpl(userRepository);
export const resetUserPasswordUseCase = new ResetUserPasswordUseCaseImpl(userRepository);
export const deleteUserByAdminUseCase = new DeleteUserByAdminUseCaseImpl(userRepository);

export const registerClientApplicationUseCase = new RegisterClientApplicationUseCaseImpl(
  clientApplicationRepository,
);
export const listClientApplicationsUseCase = new ListClientApplicationsUseCaseImpl(
  clientApplicationRepository,
);
export const getClientApplicationUseCase = new GetClientApplicationUseCaseImpl(
  clientApplicationRepository,
);
export const setClientApplicationEnabledUseCase = new SetClientApplicationEnabledUseCaseImpl(
  clientApplicationRepository,
);
export const getClientApplicationIntegrationUseCase =
  new GetClientApplicationIntegrationUseCaseImpl(clientApplicationIntegrationRepository);
export const updateClientApplicationIntegrationUseCase =
  new UpdateClientApplicationIntegrationUseCaseImpl(clientApplicationIntegrationRepository);
export const getPublicClientApplicationIntegrationUseCase =
  new GetPublicClientApplicationIntegrationUseCaseImpl(clientApplicationIntegrationRepository);
export const listMyClientApplicationConsentsUseCase =
  new ListMyClientApplicationConsentsUseCaseImpl(clientApplicationConsentRepository);
export const approveClientApplicationConsentUseCase =
  new ApproveClientApplicationConsentUseCaseImpl(clientApplicationConsentRepository);
export const revokeClientApplicationConsentUseCase = new RevokeClientApplicationConsentUseCaseImpl(
  clientApplicationConsentRepository,
);
export const listMyMcpClientConsentsUseCase = new ListMyMcpClientConsentsUseCaseImpl(
  mcpClientConsentRepository,
);
export const revokeMcpClientConsentUseCase = new RevokeMcpClientConsentUseCaseImpl(
  mcpClientConsentRepository,
);

export const submitContactMessageUseCase = new SubmitContactMessageUseCaseImpl(
  contactMessageRepository,
);
export const listContactMessagesForAdminUseCase = new ListContactMessagesForAdminUseCaseImpl(
  contactMessageRepository,
);
export const countContactMessagesForAdminUseCase = new CountContactMessagesForAdminUseCaseImpl(
  contactMessageRepository,
);
export const getContactMessageForAdminUseCase = new GetContactMessageForAdminUseCaseImpl(
  contactMessageRepository,
);
export const updateContactMessageForAdminUseCase = new UpdateContactMessageForAdminUseCaseImpl(
  contactMessageRepository,
);
export const sendContactReplyForAdminUseCase = new SendContactReplyForAdminUseCaseImpl(
  contactMessageRepository,
);
export const listContactRepliesForAdminUseCase = new ListContactRepliesForAdminUseCaseImpl(
  contactMessageRepository,
);

// Reserva booking widget: widget-config and booking go through the public client (never the
// Reserva user session); the partner access token is passed explicitly per request.
const clientApplicationWidgetRepository = new ClientApplicationWidgetApiRepository(
  publicResourceAxiosClient,
);
const tokenExchangeRepository = new TokenExchangeApiRepository(authAxiosClient);
export const getWidgetConfigUseCase = new GetWidgetConfigUseCaseImpl(
  clientApplicationWidgetRepository,
  clientApplicationIntegrationRepository,
);
export const exchangeIdentityTokenUseCase = new ExchangeIdentityTokenUseCaseImpl(
  tokenExchangeRepository,
);
export const createClientApplicationReservationUseCase =
  new CreateClientApplicationReservationUseCaseImpl(clientApplicationWidgetRepository);
export const downloadPartnerReservationCalendarUseCase =
  new DownloadPartnerReservationCalendarUseCaseImpl(clientApplicationWidgetRepository);
