import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import {
  Cloud,
  Sun,
  CloudRain,
  Wind,
  Droplets,
  AlertTriangle,
  Heart,
  ThermometerSun,
  ShieldAlert,
} from 'lucide-react-native';

interface WeatherData {
  temperature: number;
  humidity: number;
  windSpeed: number;
  weatherCode: number;
  precipitation: number;
  feelsLike: number;
  uvIndex: number;
}

interface ForecastDay {
  date: string;
  tempMax: number;
  tempMin: number;
  weatherCode: number;
  precipitation: number;
}

interface LivestockAlert {
  type: 'warning' | 'danger' | 'info';
  title: string;
  message: string;
  livestock: string[];
}

const LOCATIONS: Record<string, { lat: number; lon: number; name: string }> = {
  abeokuta: { lat: 7.1475, lon: 3.3619, name: 'Abeokuta, Ogun' },
  ibadan: { lat: 7.3775, lon: 3.9470, name: 'Ibadan, Oyo' },
  oyo: { lat: 7.8500, lon: 3.9333, name: 'Oyo, Oyo' },
  lagos: { lat: 6.5244, lon: 3.3792, name: 'Lagos' },
  ogun: { lat: 7.0000, lon: 3.5000, name: 'Ogun State' },
  default: { lat: 7.3775, lon: 3.9470, name: 'Southwest Nigeria' },
};

interface WeatherWidgetProps {
  branchLocation?: string | null;
  branchName?: string | null;
}

export const WeatherWidget: React.FC<WeatherWidgetProps> = ({ branchLocation, branchName }) => {
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [forecast, setForecast] = useState<ForecastDay[]>([]);
  const [loading, setLoading] = useState(true);
  const [locationName, setLocationName] = useState('Farm Location');

  const getCoordinates = () => {
    const raw = `${branchLocation || ''} ${branchName || ''}`.toLowerCase().trim();
    if (!raw) return LOCATIONS.default;
    for (const [key, value] of Object.entries(LOCATIONS)) {
      if (raw.includes(key)) {
        return value;
      }
    }
    return LOCATIONS.default;
  };

  useEffect(() => {
    let isMounted = true;
    const fetchWeather = async () => {
      try {
        setLoading(true);
        const coords = getCoordinates();
        if (isMounted) setLocationName(coords.name);

        const response = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,uv_index&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=Africa%2FLagos&forecast_days=5`
        );

        if (!response.ok) return;
        const data = await response.json();

        if (isMounted) {
          setWeather({
            temperature: data.current.temperature_2m,
            humidity: data.current.relative_humidity_2m,
            windSpeed: data.current.wind_speed_10m,
            weatherCode: data.current.weather_code,
            precipitation: data.current.precipitation,
            feelsLike: data.current.apparent_temperature,
            uvIndex: data.current.uv_index,
          });

          const forecastDays: ForecastDay[] = data.daily.time.slice(0, 5).map((date: string, i: number) => ({
            date,
            tempMax: data.daily.temperature_2m_max[i],
            tempMin: data.daily.temperature_2m_min[i],
            weatherCode: data.daily.weather_code[i],
            precipitation: data.daily.precipitation_sum[i],
          }));
          setForecast(forecastDays);
        }
      } catch (err) {
        console.warn('Mobile weather fetch error:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchWeather();
    const interval = setInterval(fetchWeather, 30 * 60 * 1000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [branchLocation, branchName]);

  const getLivestockAlerts = (): LivestockAlert[] => {
    if (!weather) return [];
    const alerts: LivestockAlert[] = [];

    if (weather.temperature > 35) {
      alerts.push({
        type: 'danger',
        title: 'Extreme Heat Stress Alert (>35°C)',
        message: 'Severe heat stress. Increase ventilation, offer cool water with electrolytes, and spray roofs.',
        livestock: ['Layers', 'Broilers'],
      });
    } else if (weather.temperature > 30) {
      alerts.push({
        type: 'warning',
        title: 'Heat Stress Advisory (>30°C)',
        message: 'May reduce feed intake & egg lay rate. Ensure ample ventilation.',
        livestock: ['Layers', 'Broilers'],
      });
    }

    if (weather.temperature < 20) {
      alerts.push({
        type: 'warning',
        title: 'Cold Weather Alert (<20°C)',
        message: 'Provide extra dry shavings & check brooder heating for chicks.',
        livestock: ['Chicks', 'Pullets'],
      });
    }

    if (weather.humidity > 85) {
      alerts.push({
        type: 'warning',
        title: 'High Humidity Alert (>85%)',
        message: 'Ammonia buildup & coccidiosis risk. Turn litter and ventilate.',
        livestock: ['All Poultry'],
      });
    }

    if (weather.precipitation > 10 || [61, 63, 65, 80, 81, 82, 95, 96, 99].includes(weather.weatherCode)) {
      alerts.push({
        type: 'info',
        title: 'Wet Weather Advisory',
        message: 'Heavy rain expected. Inspect roof leaks and feed storage.',
        livestock: ['All Livestock'],
      });
    }

    return alerts;
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const today = new Date();
    if (date.toDateString() === today.toDateString()) return 'Today';
    return date.toLocaleDateString('en-US', { weekday: 'short' });
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="small" color="#09090b" />
        <Text style={styles.loadingText}>Loading ambient farm weather...</Text>
      </View>
    );
  }

  if (!weather) return null;

  const alerts = getLivestockAlerts();

  return (
    <View style={styles.container}>
      {/* Title */}
      <View style={styles.headerRow}>
        <View style={styles.titleWithIcon}>
          <Cloud size={16} color="#09090b" />
          <Text style={styles.title}>Weather & Farm Planning</Text>
        </View>
        <View style={styles.badge}>
          <Heart size={10} color="#059669" />
          <Text style={styles.badgeText}>Livestock-Aware</Text>
        </View>
      </View>
      <Text style={styles.locationSub}>{locationName}</Text>

      {/* Main Stats Card */}
      <View style={styles.mainCard}>
        <View style={styles.tempSection}>
          <Sun size={28} color="#d97706" />
          <Text style={styles.tempText}>{Math.round(weather.temperature)}°C</Text>
        </View>
        <View style={styles.metricsGrid}>
          <View style={styles.metricItem}>
            <ThermometerSun size={12} color="#ea580c" />
            <Text style={styles.metricLabel}>Feels {Math.round(weather.feelsLike)}°</Text>
          </View>
          <View style={styles.metricItem}>
            <Droplets size={12} color="#0284c7" />
            <Text style={styles.metricLabel}>{weather.humidity}% hum</Text>
          </View>
          <View style={styles.metricItem}>
            <Wind size={12} color="#0d9488" />
            <Text style={styles.metricLabel}>{Math.round(weather.windSpeed)} km/h</Text>
          </View>
          <View style={styles.metricItem}>
            <Sun size={12} color="#ca8a04" />
            <Text style={styles.metricLabel}>UV {weather.uvIndex}</Text>
          </View>
        </View>
      </View>

      {/* Livestock Alerts */}
      {alerts.length > 0 ? (
        <View style={styles.alertsContainer}>
          {alerts.map((al, idx) => (
            <View
              key={idx}
              style={[
                styles.alertBox,
                al.type === 'danger' ? styles.alertDanger : styles.alertWarning,
              ]}
            >
              {al.type === 'danger' ? (
                <ShieldAlert size={14} color="#dc2626" />
              ) : (
                <AlertTriangle size={14} color="#d97706" />
              )}
              <View style={styles.alertContent}>
                <Text style={styles.alertTitle}>{al.title}</Text>
                <Text style={styles.alertMessage}>{al.message}</Text>
              </View>
            </View>
          ))}
        </View>
      ) : (
        <View style={styles.favorableBox}>
          <Heart size={12} color="#059669" />
          <Text style={styles.favorableText}>Conditions favorable for poultry today.</Text>
        </View>
      )}

      {/* 5-Day Outlook Scroll */}
      <Text style={styles.outlookTitle}>5-DAY OUTLOOK</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.forecastScroll}>
        {forecast.map((day) => (
          <View key={day.date} style={styles.forecastCard}>
            <Text style={styles.forecastDay}>{formatDate(day.date)}</Text>
            <Cloud size={16} color="#4b5563" style={{ marginVertical: 4 }} />
            <Text style={styles.forecastTemp}>
              {Math.round(day.tempMax)}° <Text style={{ color: '#9ca3af', fontWeight: 'normal' }}>/ {Math.round(day.tempMin)}°</Text>
            </Text>
            {day.precipitation > 0 ? (
              <Text style={styles.forecastRain}>{day.precipitation}mm</Text>
            ) : (
              <Text style={styles.forecastDry}>Dry</Text>
            )}
          </View>
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    marginVertical: 8,
  },
  loadingText: {
    fontSize: 12,
    color: '#6b7280',
    textAlign: 'center',
    marginTop: 6,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  titleWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontSize: 14,
    fontWeight: '800',
    color: '#09090b',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#a7f3d0',
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#059669',
  },
  locationSub: {
    fontSize: 11,
    color: '#6b7280',
    marginTop: 2,
    marginBottom: 10,
  },
  mainCard: {
    backgroundColor: '#f9fafb',
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#f3f4f6',
  },
  tempSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tempText: {
    fontSize: 24,
    fontWeight: '900',
    color: '#111827',
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    maxWidth: 160,
  },
  metricItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  metricLabel: {
    fontSize: 11,
    color: '#4b5563',
    fontWeight: '600',
  },
  alertsContainer: {
    marginTop: 10,
    gap: 6,
  },
  alertBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  alertDanger: {
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
  },
  alertWarning: {
    backgroundColor: '#fffbeb',
    borderColor: '#fde68a',
  },
  alertContent: {
    flex: 1,
  },
  alertTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#991b1b',
  },
  alertMessage: {
    fontSize: 10,
    color: '#7f1d1d',
    marginTop: 2,
    lineHeight: 14,
  },
  favorableBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#f0fdf4',
    padding: 8,
    borderRadius: 10,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#bbf7d0',
  },
  favorableText: {
    fontSize: 11,
    color: '#166534',
    fontWeight: '600',
  },
  outlookTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: '#6b7280',
    letterSpacing: 0.5,
    marginTop: 12,
    marginBottom: 6,
  },
  forecastScroll: {
    flexDirection: 'row',
  },
  forecastCard: {
    backgroundColor: '#f9fafb',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 10,
    padding: 8,
    alignItems: 'center',
    marginRight: 8,
    width: 68,
  },
  forecastDay: {
    fontSize: 10,
    fontWeight: '700',
    color: '#374151',
  },
  forecastTemp: {
    fontSize: 11,
    fontWeight: '800',
    color: '#111827',
  },
  forecastRain: {
    fontSize: 9,
    color: '#0284c7',
    fontWeight: '700',
    marginTop: 2,
  },
  forecastDry: {
    fontSize: 9,
    color: '#9ca3af',
    marginTop: 2,
  },
});
