import {
  DONATION_STATUS,
  VERIFICATION_STATUS,
} from '../config/constants.js';
import { donationRepository } from '../repositories/donation.repository.js';
import { ApiError } from '../utils/ApiError.js';
import {
  calculateDonationQuantities,
  computeDonationStatus,
  serializeDonation,
} from '../utils/donationStatus.js';
import { getBoundingBox } from '../utils/geo.js';
import { scoreDonationMatch } from '../utils/matchingEngine.js';

export function createDonationService(repo = donationRepository) {
  return {
    async createDonation(donor, payload, uploadedFile = null) {
      if (donor.role !== 'DONOR') {
        throw ApiError.forbidden('Only donor organizations can create donations');
      }
      if (donor.verificationStatus !== VERIFICATION_STATUS.VERIFIED) {
        throw ApiError.forbidden(
          'Your organization must be verified before publishing donations',
          'ORG_NOT_VERIFIED'
        );
      }

      let pickupAddressId = payload.pickupAddressId;
      let newAddressData = null;

      if (pickupAddressId) {
        const address = await repo.findAddressByIdAndUser(pickupAddressId, donor.id);
        if (!address) {
          throw ApiError.badRequest('Selected pickup address does not belong to your account');
        }
      } else if (
        payload.pickupAddress &&
        payload.pickupCity &&
        payload.pickupLatitude !== undefined &&
        payload.pickupLongitude !== undefined
      ) {
        newAddressData = {
          userId: donor.id,
          address: payload.pickupAddress,
          city: payload.pickupCity,
          latitude: payload.pickupLatitude,
          longitude: payload.pickupLongitude,
          isPrimary: false,
        };
      } else {
        const primary = await repo.findPrimaryAddress(donor.id);
        if (!primary) {
          throw ApiError.badRequest(
            'A valid pickup address is required. Please update your profile or provide pickup address details.'
          );
        }
        pickupAddressId = primary.id;
      }

      const imageUrl = uploadedFile
        ? `/uploads/donations/${uploadedFile.filename}`
        : payload.imageUrl || null;

      const donation = await repo.createWithOptionalAddress({
        donationData: {
          donorId: donor.id,
          title: payload.title,
          description: payload.description,
          foodCategory: payload.foodCategory,
          imageUrl,
          quantity: payload.quantity,
          unit: payload.unit,
          preparedAt: payload.preparedAt,
          expiryAt: payload.expiryAt,
          pickupDeadline: payload.pickupDeadline,
          pickupAddressId,
          isPublished: payload.isPublished ?? true,
          status: DONATION_STATUS.AVAILABLE,
        },
        newAddressData,
      });

      return serializeDonation(donation);
    },

    async listDonations(user, query) {
      const isMine = Boolean(query.mine && user.role === 'DONOR');

      const result = await repo.findManyPaginated({
        donorId: isMine ? user.id : undefined,
        search: query.search,
        foodCategory: query.foodCategory,
        city: query.city,
        minQuantity: query.minQuantity,
        maxQuantity: query.maxQuantity,
        expiringBefore: query.expiringBefore,
        expiringAfter: query.expiringAfter,
        status: query.status,
        publishedOnly: isMine || user.role === 'ADMIN' ? false : true,
        excludeExpired: isMine || user.role === 'ADMIN' ? false : true,
        sort: query.sort,
        page: query.page,
        limit: query.limit,
      });

      return {
        items: result.items.map(serializeDonation),
        meta: {
          total: result.total,
          page: result.page,
          limit: result.limit,
          totalPages: result.totalPages,
        },
      };
    },

    async getDonationById(id, user) {
      const donation = await repo.findById(id);
      if (!donation) {
        throw ApiError.notFound('Donation not found');
      }

      const isOwner = user && donation.donorId === user.id;
      const isAdmin = user && user.role === 'ADMIN';

      if (!donation.isPublished && !isOwner && !isAdmin) {
        throw ApiError.notFound('Donation not found');
      }

      const serialized = serializeDonation(donation);

      // Expose individual reservation list only to owning donor or admin
      if (isOwner || isAdmin) {
        serialized.reservations = donation.reservations.map((r) => ({
          ...r,
          reservedQuantity: Number(r.reservedQuantity),
        }));
      }

      return serialized;
    },

    async updateDonation(id, donor, payload, uploadedFile = null) {
      const existing = await repo.findById(id);
      if (!existing) {
        throw ApiError.notFound('Donation not found');
      }
      if (existing.donorId !== donor.id && donor.role !== 'ADMIN') {
        throw ApiError.forbidden('You can only edit your own donations');
      }
      if (existing.status === DONATION_STATUS.CANCELLED) {
        throw ApiError.badRequest('Cancelled donations cannot be modified');
      }
      if (existing.status === DONATION_STATUS.COMPLETED) {
        throw ApiError.badRequest('Completed donations cannot be modified');
      }

      if (payload.pickupAddressId) {
        const address = await repo.findAddressByIdAndUser(
          payload.pickupAddressId,
          existing.donorId
        );
        if (!address) {
          throw ApiError.badRequest('Selected pickup address does not belong to your account');
        }
      }

      const updated = await repo.updateWithLock(id, async (locked, reservations) => {
        const preparedAt = payload.preparedAt ?? new Date(locked.preparedAt);
        const expiryAt = payload.expiryAt ?? new Date(locked.expiryAt);
        const pickupDeadline = payload.pickupDeadline ?? new Date(locked.pickupDeadline);
        const quantity = payload.quantity ?? Number(locked.quantity);

        if (expiryAt <= preparedAt) {
          throw ApiError.badRequest('Expiry time must be after preparation time');
        }
        if (pickupDeadline < preparedAt || pickupDeadline > expiryAt) {
          throw ApiError.badRequest(
            'Pickup deadline must be between preparation time and expiry time'
          );
        }

        const qtys = calculateDonationQuantities(quantity, reservations);
        if (quantity < qtys.allocatedQuantity) {
          throw ApiError.conflict(
            `Cannot reduce quantity below ${qtys.allocatedQuantity} because active/completed reservations already hold that stock.`
          );
        }

        const nextStatus = computeDonationStatus({
          currentStatus: locked.status,
          totalQuantity: quantity,
          expiryAt,
          activeReservedQuantity: qtys.reservedQuantity,
          completedQuantity: qtys.completedQuantity,
        });

        const data = { status: nextStatus };
        if (payload.title !== undefined) data.title = payload.title;
        if (payload.description !== undefined) data.description = payload.description;
        if (payload.foodCategory !== undefined) data.foodCategory = payload.foodCategory;
        if (payload.quantity !== undefined) data.quantity = payload.quantity;
        if (payload.unit !== undefined) data.unit = payload.unit;
        if (payload.preparedAt !== undefined) data.preparedAt = payload.preparedAt;
        if (payload.expiryAt !== undefined) data.expiryAt = payload.expiryAt;
        if (payload.pickupDeadline !== undefined) data.pickupDeadline = payload.pickupDeadline;
        if (payload.pickupAddressId !== undefined) data.pickupAddressId = payload.pickupAddressId;
        if (payload.isPublished !== undefined) data.isPublished = payload.isPublished;

        if (uploadedFile) {
          data.imageUrl = `/uploads/donations/${uploadedFile.filename}`;
        } else if (payload.imageUrl !== undefined) {
          data.imageUrl = payload.imageUrl;
        }

        return data;
      });

      return serializeDonation(updated);
    },

    async cancelDonation(id, donor) {
      const existing = await repo.findById(id);
      if (!existing) {
        throw ApiError.notFound('Donation not found');
      }
      if (existing.donorId !== donor.id && donor.role !== 'ADMIN') {
        throw ApiError.forbidden('You can only cancel your own donations');
      }
      if (existing.status === DONATION_STATUS.CANCELLED) {
        throw ApiError.badRequest('Donation is already cancelled');
      }

      const updated = await repo.updateWithLock(id, async (locked, reservations) => {
        const activeCount = reservations.filter(
          (r) => r.status === 'PENDING' || r.status === 'CONFIRMED'
        ).length;

        if (activeCount > 0) {
          throw ApiError.conflict(
            'Cannot cancel a donation that has active reservations. Please reject or cancel those reservations first.'
          );
        }

        if (locked.status === DONATION_STATUS.COMPLETED) {
          throw ApiError.badRequest('Completed donations cannot be cancelled');
        }

        return {
          status: DONATION_STATUS.CANCELLED,
          isPublished: false,
        };
      });

      return serializeDonation(updated);
    },

    async discoverNearby(user, query) {
      const primaryAddress =
        user?.addresses?.find((a) => a.isPrimary) || user?.addresses?.[0] || null;
      const lat =
        query.latitude !== undefined
          ? Number(query.latitude)
          : primaryAddress
          ? Number(primaryAddress.latitude)
          : undefined;
      const lng =
        query.longitude !== undefined
          ? Number(query.longitude)
          : primaryAddress
          ? Number(primaryAddress.longitude)
          : undefined;

      const hasCoords =
        typeof lat === 'number' && !Number.isNaN(lat) && typeof lng === 'number' && !Number.isNaN(lng);

      const radiusKm = query.radiusKm || undefined;
      const boundingBox =
        hasCoords && radiusKm ? getBoundingBox(lat, lng, radiusKm) : null;

      const rawItems = await repo.findDiscoverableForMatching({
        boundingBox,
        foodCategory: query.foodCategory,
        search: query.search,
      });

      const receiverContext = {
        latitude: hasCoords ? lat : undefined,
        longitude: hasCoords ? lng : undefined,
        maxRadiusKm: radiusKm || 20,
        preferredCategories: query.preferredCategories || [],
        operatingCapacity: query.operatingCapacity,
        preferredQuantity: query.preferredQuantity,
      };

      const now = new Date();
      let enriched = rawItems
        .map(serializeDonation)
        .filter((d) => d.remainingQuantity > 0)
        .map((d) => {
          const match = scoreDonationMatch(d, receiverContext, undefined, now);
          return {
            ...d,
            ...match,
          };
        });

      // Exact Haversine radius filter
      if (hasCoords && radiusKm) {
        enriched = enriched.filter(
          (d) => d.distanceKm !== null && d.distanceKm <= radiusKm
        );
      }

      // Sorting
      if (query.sort === 'proximity') {
        enriched.sort((a, b) => (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999));
      } else if (query.sort === 'expiring_soon') {
        enriched.sort((a, b) => new Date(a.expiryAt) - new Date(b.expiryAt));
      } else if (query.sort === 'newest') {
        enriched.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      } else {
        enriched.sort((a, b) => b.matchScore - a.matchScore);
      }

      const total = enriched.length;
      const page = query.page || 1;
      const limit = query.limit || 20;
      const start = (page - 1) * limit;
      const paged = enriched.slice(start, start + limit);

      return {
        items: paged,
        meta: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit) || 1,
          center: hasCoords ? { latitude: lat, longitude: lng } : null,
          radiusKm: radiusKm || null,
        },
      };
    },
  };
}

export const donationService = createDonationService();
