import axios from 'axios';
import NodeCache from 'node-cache';
import { CommonErrors } from '../middleware/errorHandler.js';
import { serviceLogger } from '../utils/logger.js';
import redisClient from '../config/redis.js';

/**
 * Servicio de geolocalización y cálculos geográficos
 */
export class GeoService {
  constructor() {
    // Cache local para direcciones geocodificadas (30 minutos)
    this.geocodeCache = new NodeCache({ stdTTL: 1800 });
    
    // Configuración de Google Maps API
    this.googleMapsApiKey = process.env.GOOGLE_MAPS_API_KEY;
    this.googleMapsBaseUrl = 'https://maps.googleapis.com/maps/api';
  }

  /**
   * Geocodificar una dirección (obtener coordenadas)
   */
  async geocodeAddress(address) {
    try {
      // Verificar cache local primero
      const cacheKey = `geocode:${address.toLowerCase().trim()}`;
      let cached = this.geocodeCache.get(cacheKey);
      
      if (cached) {
        serviceLogger.external('google-maps', 'geocode', 0, true);
        return cached;
      }

      // Verificar cache Redis
      cached = await redisClient.get(cacheKey);
      if (cached) {
        const result = JSON.parse(cached);
        this.geocodeCache.set(cacheKey, result);
        serviceLogger.external('google-maps', 'geocode', 0, true);
        return result;
      }

      // Llamar a Google Maps API
      const startTime = Date.now();
      const response = await axios.get(`${this.googleMapsBaseUrl}/geocode/json`, {
        params: {
          address,
          key: this.googleMapsApiKey,
          language: 'es',
          region: 'mx'
        },
        timeout: 5000
      });

      const responseTime = Date.now() - startTime;

      if (response.data.status === 'OK' && response.data.results.length > 0) {
        const result = response.data.results[0];
        const geocodeResult = {
          latitude: result.geometry.location.lat,
          longitude: result.geometry.location.lng,
          formattedAddress: result.formatted_address,
          placeId: result.place_id,
          addressComponents: this.parseAddressComponents(result.address_components),
          types: result.types,
          viewport: result.geometry.viewport,
          bounds: result.geometry.bounds
        };

        // Guardar en ambos caches
        this.geocodeCache.set(cacheKey, geocodeResult);
        await redisClient.setex(cacheKey, 86400, JSON.stringify(geocodeResult)); // 24 horas

        serviceLogger.external('google-maps', 'geocode', responseTime, true);
        return geocodeResult;

      } else {
        throw CommonErrors.NOT_FOUND('Dirección', 'No se pudo encontrar la dirección especificada');
      }

    } catch (error) {
      serviceLogger.external('google-maps', 'geocode', 0, false, error);
      
      if (error.response?.status === 429) {
        throw CommonErrors.QUOTA_EXCEEDED('Límite de geocodificación excedido');
      }
      
      if (error.isOperational) {
        throw error;
      }
      
      throw CommonErrors.EXTERNAL_SERVICE_ERROR('geocodificación');
    }
  }

  /**
   * Geocodificación inversa (obtener dirección desde coordenadas)
   */
  async reverseGeocode(latitude, longitude) {
    try {
      const cacheKey = `reverse_geocode:${latitude}:${longitude}`;
      let cached = this.geocodeCache.get(cacheKey);
      
      if (cached) {
        return cached;
      }

      // Verificar cache Redis
      cached = await redisClient.get(cacheKey);
      if (cached) {
        const result = JSON.parse(cached);
        this.geocodeCache.set(cacheKey, result);
        return result;
      }

      const startTime = Date.now();
      const response = await axios.get(`${this.googleMapsBaseUrl}/geocode/json`, {
        params: {
          latlng: `${latitude},${longitude}`,
          key: this.googleMapsApiKey,
          language: 'es',
          region: 'mx'
        },
        timeout: 5000
      });

      const responseTime = Date.now() - startTime;

      if (response.data.status === 'OK' && response.data.results.length > 0) {
        const result = response.data.results[0];
        const reverseResult = {
          formattedAddress: result.formatted_address,
          placeId: result.place_id,
          addressComponents: this.parseAddressComponents(result.address_components),
          types: result.types,
          latitude,
          longitude
        };

        // Guardar en cache
        this.geocodeCache.set(cacheKey, reverseResult);
        await redisClient.setex(cacheKey, 86400, JSON.stringify(reverseResult));

        serviceLogger.external('google-maps', 'reverse-geocode', responseTime, true);
        return reverseResult;

      } else {
        throw CommonErrors.NOT_FOUND('Coordenadas', 'No se pudo obtener la dirección para estas coordenadas');
      }

    } catch (error) {
      serviceLogger.external('google-maps', 'reverse-geocode', 0, false, error);
      
      if (error.isOperational) {
        throw error;
      }
      
      throw CommonErrors.EXTERNAL_SERVICE_ERROR('geocodificación inversa');
    }
  }

  /**
   * Calcular distancia entre dos puntos usando fórmula de Haversine
   */
  calculateDistance(lat1, lon1, lat2, lon2, unit = 'km') {
    const R = unit === 'km' ? 6371 : 3959; // Radio de la Tierra en km o millas
    
    const dLat = this.toRadians(lat2 - lat1);
    const dLon = this.toRadians(lon2 - lon1);
    
    const a = 
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.toRadians(lat1)) * Math.cos(this.toRadians(lat2)) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const distance = R * c;
    
    return Math.round(distance * 100) / 100; // Redondear a 2 decimales
  }

  /**
   * Encontrar negocios dentro de un radio específico
   */
  async findBusinessesNearby(userLat, userLon, radiusKm = 10, businessList = []) {
    const nearbyBusinesses = [];

    for (const business of businessList) {
      if (business.latitude && business.longitude) {
        const distance = this.calculateDistance(
          userLat, 
          userLon, 
          business.latitude, 
          business.longitude
        );

        if (distance <= radiusKm) {
          nearbyBusinesses.push({
            ...business,
            distance,
            distanceText: this.formatDistance(distance)
          });
        }
      }
    }

    // Ordenar por distancia
    return nearbyBusinesses.sort((a, b) => a.distance - b.distance);
  }

  /**
   * Obtener información de una zona/ciudad
   */
  async getAreaInfo(latitude, longitude) {
    try {
      const reverseResult = await this.reverseGeocode(latitude, longitude);
      const addressComponents = reverseResult.addressComponents;

      return {
        city: addressComponents.city || addressComponents.locality,
        state: addressComponents.state || addressComponents.administrativeAreaLevel1,
        country: addressComponents.country,
        postalCode: addressComponents.postalCode,
        neighborhood: addressComponents.neighborhood || addressComponents.sublocality,
        formattedAddress: reverseResult.formattedAddress
      };

    } catch (error) {
      throw CommonErrors.EXTERNAL_SERVICE_ERROR('información de área');
    }
  }

  /**
   * Validar coordenadas
   */
  validateCoordinates(latitude, longitude) {
    const lat = parseFloat(latitude);
    const lon = parseFloat(longitude);

    if (isNaN(lat) || isNaN(lon)) {
      throw CommonErrors.VALIDATION_ERROR('Las coordenadas deben ser números válidos');
    }

    if (lat < -90 || lat > 90) {
      throw CommonErrors.VALIDATION_ERROR('La latitud debe estar entre -90 y 90 grados');
    }

    if (lon < -180 || lon > 180) {
      throw CommonErrors.VALIDATION_ERROR('La longitud debe estar entre -180 y 180 grados');
    }

    return { latitude: lat, longitude: lon };
  }

  /**
   * Obtener sugerencias de autocompletado para direcciones
   */
  async getAddressSuggestions(input, sessionToken = null) {
    try {
      const cacheKey = `autocomplete:${input.toLowerCase().trim()}`;
      let cached = await redisClient.get(cacheKey);
      
      if (cached) {
        return JSON.parse(cached);
      }

      const startTime = Date.now();
      const response = await axios.get(`${this.googleMapsBaseUrl}/place/autocomplete/json`, {
        params: {
          input,
          key: this.googleMapsApiKey,
          language: 'es',
          components: 'country:mx',
          types: 'address',
          sessiontoken: sessionToken
        },
        timeout: 5000
      });

      const responseTime = Date.now() - startTime;

      if (response.data.status === 'OK') {
        const suggestions = response.data.predictions.map(prediction => ({
          placeId: prediction.place_id,
          description: prediction.description,
          mainText: prediction.structured_formatting.main_text,
          secondaryText: prediction.structured_formatting.secondary_text,
          types: prediction.types
        }));

        // Cache por 1 hora
        await redisClient.setex(cacheKey, 3600, JSON.stringify(suggestions));

        serviceLogger.external('google-maps', 'autocomplete', responseTime, true);
        return suggestions;

      } else {
        return [];
      }

    } catch (error) {
      serviceLogger.external('google-maps', 'autocomplete', 0, false, error);
      return [];
    }
  }

  /**
   * Obtener detalles de un lugar por Place ID
   */
  async getPlaceDetails(placeId) {
    try {
      const cacheKey = `place_details:${placeId}`;
      let cached = await redisClient.get(cacheKey);
      
      if (cached) {
        return JSON.parse(cached);
      }

      const startTime = Date.now();
      const response = await axios.get(`${this.googleMapsBaseUrl}/place/details/json`, {
        params: {
          place_id: placeId,
          key: this.googleMapsApiKey,
          language: 'es',
          fields: 'formatted_address,geometry,address_components,name,types'
        },
        timeout: 5000
      });

      const responseTime = Date.now() - startTime;

      if (response.data.status === 'OK') {
        const place = response.data.result;
        const details = {
          placeId,
          name: place.name,
          formattedAddress: place.formatted_address,
          latitude: place.geometry.location.lat,
          longitude: place.geometry.location.lng,
          addressComponents: this.parseAddressComponents(place.address_components),
          types: place.types,
          viewport: place.geometry.viewport
        };

        // Cache por 24 horas
        await redisClient.setex(cacheKey, 86400, JSON.stringify(details));

        serviceLogger.external('google-maps', 'place-details', responseTime, true);
        return details;

      } else {
        throw CommonErrors.NOT_FOUND('Lugar', 'No se encontraron detalles para este lugar');
      }

    } catch (error) {
      serviceLogger.external('google-maps', 'place-details', 0, false, error);
      
      if (error.isOperational) {
        throw error;
      }
      
      throw CommonErrors.EXTERNAL_SERVICE_ERROR('detalles de lugar');
    }
  }

  /**
   * Generar polígono para área de cobertura
   */
  generateServiceArea(centerLat, centerLon, radiusKm, points = 12) {
    const coordinates = [];
    const earthRadius = 6371; // km

    for (let i = 0; i < points; i++) {
      const angle = (i * 360) / points;
      const angleRad = this.toRadians(angle);

      const lat = Math.asin(
        Math.sin(this.toRadians(centerLat)) * Math.cos(radiusKm / earthRadius) +
        Math.cos(this.toRadians(centerLat)) * Math.sin(radiusKm / earthRadius) * Math.cos(angleRad)
      );

      const lon = this.toRadians(centerLon) + Math.atan2(
        Math.sin(angleRad) * Math.sin(radiusKm / earthRadius) * Math.cos(this.toRadians(centerLat)),
        Math.cos(radiusKm / earthRadius) - Math.sin(this.toRadians(centerLat)) * Math.sin(lat)
      );

      coordinates.push([
        this.toDegrees(lon),
        this.toDegrees(lat)
      ]);
    }

    // Cerrar el polígono
    coordinates.push(coordinates[0]);

    return {
      type: 'Polygon',
      coordinates: [coordinates]
    };
  }

  /**
   * Verificar si un punto está dentro del área de servicio
   */
  isPointInServiceArea(pointLat, pointLon, centerLat, centerLon, radiusKm) {
    const distance = this.calculateDistance(pointLat, pointLon, centerLat, centerLon);
    return distance <= radiusKm;
  }

  /**
   * Parsear componentes de dirección de Google Maps
   */
  parseAddressComponents(components) {
    const result = {};

    components.forEach(component => {
      const types = component.types;
      const longName = component.long_name;
      const shortName = component.short_name;

      if (types.includes('street_number')) {
        result.streetNumber = longName;
      }
      if (types.includes('route')) {
        result.street = longName;
      }
      if (types.includes('neighborhood') || types.includes('sublocality')) {
        result.neighborhood = longName;
      }
      if (types.includes('locality')) {
        result.city = longName;
      }
      if (types.includes('administrative_area_level_1')) {
        result.state = longName;
        result.stateCode = shortName;
      }
      if (types.includes('country')) {
        result.country = longName;
        result.countryCode = shortName;
      }
      if (types.includes('postal_code')) {
        result.postalCode = longName;
      }
    });

    return result;
  }

  /**
   * Formatear distancia para mostrar
   */
  formatDistance(distance) {
    if (distance < 1) {
      return `${Math.round(distance * 1000)}m`;
    } else {
      return `${distance}km`;
    }
  }

  /**
   * Convertir grados a radianes
   */
  toRadians(degrees) {
    return degrees * (Math.PI / 180);
  }

  /**
   * Convertir radianes a grados
   */
  toDegrees(radians) {
    return radians * (180 / Math.PI);
  }

  /**
   * Limpiar cache de geocodificación
   */
  clearGeoCache() {
    this.geocodeCache.flushAll();
  }

  /**
   * Obtener estadísticas del cache
   */
  getCacheStats() {
    return {
      keys: this.geocodeCache.keys().length,
      stats: this.geocodeCache.getStats()
    };
  }
}

// Exportar instancia singleton
export default new GeoService();