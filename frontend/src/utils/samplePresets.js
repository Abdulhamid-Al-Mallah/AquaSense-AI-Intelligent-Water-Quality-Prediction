// Realistic sample presets for quick demonstrations
export const DEMO_PRESET_SAMPLES = {
  cleanSpringWater: {
    label: 'Clean Natural Spring Water (Pristine)',
    data: {
      location: 'Mountain Spring Basin #4',
      ph: 7.6,
      turbidity: 1.8,
      temperature: 18.5,
      do: 8.4,
      bod: 1.5,
      lead: 0.003,
      mercury: 0.0003,
      arsenic: 0.003
    }
  },
  urbanRiverWater: {
    label: 'Moderate Urban River Sample (Suspended Solids)',
    data: {
      location: 'Metro River Sector B',
      ph: 7.2,
      turbidity: 5.8,
      temperature: 25.0,
      do: 6.2,
      bod: 4.1,
      lead: 0.007,
      mercury: 0.0008,
      arsenic: 0.007
    }
  },
  industrialEffluent: {
    label: 'Severe Heavy Metal Contamination (Industrial Runoff)',
    data: {
      location: 'Industrial Effluent Outflow #2',
      ph: 5.8,
      turbidity: 16.5,
      temperature: 31.0,
      do: 3.1,
      bod: 8.8,
      lead: 0.024,
      mercury: 0.0085,
      arsenic: 0.022
    }
  }
};

// '' means not entered, which is different from a measured 0
export const EMPTY_SAMPLE = {
  location: '', ph: '', turbidity: '', temperature: '', do: '', bod: '', lead: '', mercury: '', arsenic: '', alkalinity: ''
};
export const REQUIRED_MEASUREMENTS = ['ph', 'turbidity', 'temperature', 'do', 'bod', 'lead', 'mercury', 'arsenic'];

export const countEntered = (values) => REQUIRED_MEASUREMENTS.filter((key) => values[key] !== '').length;
