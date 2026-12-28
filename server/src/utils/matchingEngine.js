import { DEFAULT_MATCHING_WEIGHTS } from '../config/constants.js';
import { haversineDistanceKm } from './geo.js';

/**
 * Normalizes custom scoring weights so they always sum to 1.0.
 */
export function normalizeWeights(customWeights = {}) {
  const merged = {
    distance: customWeights.distance ?? DEFAULT_MATCHING_WEIGHTS.distance,
    urgency: customWeights.urgency ?? DEFAULT_MATCHING_WEIGHTS.urgency,
    category: customWeights.category ?? DEFAULT_MATCHING_WEIGHTS.category,
    quantity: customWeights.quantity ?? DEFAULT_MATCHING_WEIGHTS.quantity,
    capacity: customWeights.capacity ?? DEFAULT_MATCHING_WEIGHTS.capacity,
  };

  const sum = Object.values(merged).reduce((acc, v) => acc + Math.max(0, Number(v)), 0);
  if (sum <= 0) return { ...DEFAULT_MATCHING_WEIGHTS };

  return Object.fromEntries(
    Object.entries(merged).map(([k, v]) => [k, Math.max(0, Number(v)) / sum])
  );
}

/**
 * Transparent rule-based Smart Food Matching Engine.
 * Ranks available donations using five explainable, weighted factors:
 *   1. Distance from receiver
 *   2. Time remaining before expiry (urgency)
 *   3. Receiver's requested food categories
 *   4. Available quantity relative to preferred quantity
 *   5. Fit within receiver's operating capacity
 */
export function scoreDonationMatch(donation, receiverContext = {}, customWeights = {}, now = new Date()) {
  const weights = normalizeWeights(customWeights);
  const explanations = [];

  const maxRadiusKm = Number(receiverContext.maxRadiusKm) > 0 ? Number(receiverContext.maxRadiusKm) : 20;
  const preferredCategories = Array.isArray(receiverContext.preferredCategories)
    ? receiverContext.preferredCategories
    : [];
  const operatingCapacity =
    receiverContext.operatingCapacity !== undefined && receiverContext.operatingCapacity !== null
      ? Number(receiverContext.operatingCapacity)
      : null;
  const preferredQuantity =
    receiverContext.preferredQuantity !== undefined && receiverContext.preferredQuantity !== null
      ? Number(receiverContext.preferredQuantity)
      : operatingCapacity;

  // 1. Distance score (0..100)
  let distanceKm = null;
  let distanceScore = 50;
  const dLat = donation.pickupAddress?.latitude;
  const dLng = donation.pickupAddress?.longitude;
  if (
    receiverContext.latitude !== undefined &&
    receiverContext.longitude !== undefined &&
    typeof dLat === 'number' &&
    typeof dLng === 'number'
  ) {
    distanceKm = haversineDistanceKm(receiverContext.latitude, receiverContext.longitude, dLat, dLng);
    distanceScore = Math.max(0, Math.min(100, Math.round((1 - distanceKm / (maxRadiusKm * 1.25)) * 100)));
    if (distanceKm <= 2) {
      explanations.push(`Very close (${distanceKm} km away)`);
    } else if (distanceKm <= 5) {
      explanations.push(`Nearby pickup (${distanceKm} km away)`);
    } else {
      explanations.push(`${distanceKm} km from your location`);
    }
  } else {
    explanations.push('Distance unavailable (neutral score applied)');
  }

  // 2. Expiry urgency score (0..100) — sooner expiry ranks higher so food is rescued in time
  const hoursRemaining = Math.max(
    0,
    (new Date(donation.expiryAt).getTime() - now.getTime()) / (1000 * 60 * 60)
  );
  let urgencyScore = 20;
  if (hoursRemaining <= 3) {
    urgencyScore = 100;
    explanations.push(`Urgent rescue: expires in ${hoursRemaining.toFixed(1)}h`);
  } else if (hoursRemaining <= 6) {
    urgencyScore = 85;
    explanations.push(`Pickup needed soon (${hoursRemaining.toFixed(1)}h remaining)`);
  } else if (hoursRemaining <= 12) {
    urgencyScore = 65;
    explanations.push(`${Math.round(hoursRemaining)}h remaining before expiry`);
  } else if (hoursRemaining <= 24) {
    urgencyScore = 45;
  } else {
    urgencyScore = 25;
  }

  // 3. Category match score (0..100)
  let categoryScore = 60;
  if (preferredCategories.length > 0) {
    if (preferredCategories.includes(donation.foodCategory)) {
      categoryScore = 100;
      explanations.push(`Matches preferred category (${donation.foodCategory})`);
    } else {
      categoryScore = 20;
      explanations.push(`Outside selected food categories`);
    }
  } else {
    explanations.push('No category preference set (neutral score applied)');
  }

  // 4. Available quantity score (0..100)
  const remaining = Number(donation.remainingQuantity ?? donation.quantity ?? 0);
  let quantityScore = 50;
  if (preferredQuantity && preferredQuantity > 0) {
    const ratio = remaining / preferredQuantity;
    if (ratio >= 0.6 && ratio <= 1.2) {
      quantityScore = 100;
      explanations.push(`Available quantity (${remaining}) closely matches your target (${preferredQuantity})`);
    } else if (ratio >= 0.3 && ratio < 0.6) {
      quantityScore = 70;
    } else if (ratio > 1.2) {
      quantityScore = 65;
    } else {
      quantityScore = 35;
    }
  } else {
    // Without a target, reward larger rescueable batches moderately
    quantityScore = Math.min(100, Math.round(40 + Math.min(remaining, 100) * 0.6));
  }

  // 5. Receiver operating capacity fit (0..100)
  let capacityScore = 70;
  if (operatingCapacity && operatingCapacity > 0) {
    if (remaining <= operatingCapacity) {
      capacityScore = 100;
      explanations.push(`Fits within your operating capacity (${operatingCapacity})`);
    } else {
      const fitRatio = operatingCapacity / remaining;
      capacityScore = Math.max(25, Math.round(fitRatio * 100));
      explanations.push(`Exceeds single-pickup capacity (${operatingCapacity}); partial reservation recommended`);
    }
  }

  const weighted = {
    distance: Math.round(distanceScore * weights.distance * 100) / 100,
    urgency: Math.round(urgencyScore * weights.urgency * 100) / 100,
    category: Math.round(categoryScore * weights.category * 100) / 100,
    quantity: Math.round(quantityScore * weights.quantity * 100) / 100,
    capacity: Math.round(capacityScore * weights.capacity * 100) / 100,
  };

  const matchScore = Math.min(
    100,
    Math.round(
      weighted.distance +
        weighted.urgency +
        weighted.category +
        weighted.quantity +
        weighted.capacity
    )
  );

  return {
    distanceKm,
    hoursRemaining: Math.round(hoursRemaining * 10) / 10,
    matchScore,
    matchBreakdown: {
      weights,
      scores: {
        distance: distanceScore,
        urgency: urgencyScore,
        category: categoryScore,
        quantity: quantityScore,
        capacity: capacityScore,
      },
      weighted,
      explanations,
    },
  };
}
