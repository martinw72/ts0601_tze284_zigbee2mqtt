/**
 * External converter for TS0601 (_TZE284_qf5mzewi)
 *
 * Install:
 *   /opt/zigbee2mqtt/data/external_converters/tze284.js
 */

const exposes = require('zigbee-herdsman-converters/lib/exposes');
const tuya = require('zigbee-herdsman-converters/lib/tuya');

const e = exposes.presets;
const ea = exposes.access;

const vc = tuya.valueConverter;
const vcb = tuya.valueConverterBasic ?? vc;

const definition = {

    fingerprint:[{
        modelID:'TS0601',
        manufacturerName:'_TZE284_qf5mzewi',
    }],

    model:'TS0601_qf5mzewi',
    vendor:'Tuya',
    description:'Temperature & humidity sensor with display',

    fromZigbee:[
        tuya.fz.datapoints,
        {
            cluster: 'manuSpecificTuya',
            type: ['commandMcuSyncTime'],
            convert: async (model, msg, publish, options, meta) => {
                // Aktuelle UTC-Zeit in Sekunden
                const nowUtc = Math.round(Date.now() / 1000);
                
                // Automatischer Offset vom System (Home Assistant) in Sekunden
                // getTimezoneOffset() liefert Minuten, z.B. -120 für CEST (Sommerzeit)
                const systemOffsetSeconds = -(new Date().getTimezoneOffset() * 60);
                
                // Lokale Zeit berechnen
                const localTime = nowUtc + systemOffsetSeconds;

                const payload = {
                    payloadSize: 8,
                    payload: [
                        (nowUtc >> 24) & 0xFF, (nowUtc >> 16) & 0xFF, (nowUtc >> 8) & 0xFF, nowUtc & 0xFF,
                        (localTime >> 24) & 0xFF, (localTime >> 16) & 0xFF, (localTime >> 8) & 0xFF, localTime & 0xFF,
                    ],
                };

                await msg.endpoint.command(
                    'manuSpecificTuya',
                    'mcuSyncTime',
                    payload,
                    {disableDefaultResponse: true},
                );
                return {};
            },
        }
    ],

    toZigbee:[
        tuya.tz.datapoints,
        {
            key: ['clock_offset'],
            convertSet: async (entity, key, value, meta) => {
                const offset = Number(value);
                if (Number.isNaN(offset)) {
                    throw new Error('clock_offset must be a number');
                }
                if (!meta.device.meta) meta.device.meta = {};
                meta.device.meta.clockOffset = offset;
                return {state: {clock_offset: offset}};
            },
            convertGet: async (entity, key, meta) => {
                const offset = meta.device.meta?.clockOffset ?? 0;
                return {state: {clock_offset: offset}};
            },
        },
    ],

    configure: tuya.configureMagicPacket,

    extend:[
        tuya.modernExtend.tuyaBase({
            dp:true,
            queryOnConfigure:true,
            queryIntervalSeconds:60,
            timeStart:'off',
        }),
    ],

    exposes:[

        e.temperature(),
        e.humidity(),
        e.battery(),

        exposes.enum('temperature_unit',ea.STATE_SET,['celsius','fahrenheit']),

        exposes.numeric('max_temperature',ea.STATE_SET).withUnit('°C'),
        exposes.numeric('min_temperature',ea.STATE_SET).withUnit('°C'),

        exposes.numeric('max_humidity',ea.STATE_SET).withUnit('%'),
        exposes.numeric('min_humidity',ea.STATE_SET).withUnit('%'),

        exposes.enum('temperature_alarm', ea.STATE, ['lower_alarm', 'upper_alarm', 'cancel'])
            .withDescription('Temperature alarm status (too cold, too warm, or OK)'),
        exposes.enum('humidity_alarm', ea.STATE, ['lower_alarm', 'upper_alarm', 'cancel'])
            .withDescription('Humidity alarm status (too dry, too humid, or OK)'),

        exposes.numeric('temperature_report_interval',ea.STATE_SET).withUnit('s'),

        exposes.numeric('temperature_sensitivity',ea.STATE_SET).withUnit('°C'),
        exposes.numeric('humidity_sensitivity',ea.STATE_SET).withUnit('%'),

        exposes.numeric('temperature_calibration',ea.STATE_SET)
            .withUnit('°C')
            .withValueMin(-10)    // Erlaubt Werte ab -10 °C
            .withValueMax(10)     // Erlaubt Werte bis +10 °C
            .withValueStep(0.1)   // Ermöglicht präzise Schritte im UI,
            .withDescription('Temperature Calibration'),
        exposes.numeric('humidity_calibration',ea.STATE_SET)
            .withUnit('%')
            .withValueMin(-10)    // Erlaubt Werte ab -15 °C
            .withValueMax(10)     // Erlaubt Werte bis +15 °C
            .withValueStep(1)   // Ermöglicht präzise Schritte im UI,
            .withDescription('Humidity Calibration'),
    ],

    meta:{

        tuyaDatapoints:[

            [1,'temperature',vc.divideBy10],
            [2,'humidity',vc.raw],
            [4,'battery',vc.raw],

            [9,'temperature_unit',
                (vcb.lookup
                    ? vcb.lookup({celsius:tuya.enum(0),fahrenheit:tuya.enum(1)})
                    : vc.raw)],

            [10,'max_temperature',vc.divideBy10],
            [11,'min_temperature',vc.divideBy10],

            [12,'max_humidity',vc.raw],
            [13,'min_humidity',vc.raw],

            [14,'temperature_alarm', tuya.valueConverterBasic.lookup({
                'lower_alarm': tuya.enum(0),
                'upper_alarm': tuya.enum(1),
                'cancel': tuya.enum(2)
            })],
            [15,'humidity_alarm', tuya.valueConverterBasic.lookup({
                'lower_alarm': tuya.enum(0),
                'upper_alarm': tuya.enum(1),
                'cancel': tuya.enum(2)
            })],

            [17,'temperature_report_interval',vc.raw],

            [19,'temperature_sensitivity',vc.divideBy10],
            [20,'humidity_sensitivity',vc.raw],

            [23,'temperature_calibration', {
                from: (v) => {
                    let value = v;
                    if (value > 0x7FFFFFFF) value -= 0x100000000;
                    return value / 10;
                },
                to: (v) => {
                    const value = Math.round(v * 10);
                    if (value < 0) return value + 0x100000000;
                    return value;
                }
            }],
            [24,'humidity_calibration', {
                from: (v) => {
                    let value = v;
                    if (value > 0x7FFFFFFF) value -= 0x100000000;
                    return value; // Ganzzahl, keine Division durch 10!
                },
                to: (v) => {
                    const value = Math.round(v);
                    if (value < 0) return value + 0x100000000;
                    return value;
                }
            }],
        ],
    },
};

module.exports = definition;