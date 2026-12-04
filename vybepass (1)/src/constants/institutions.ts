import type { InstitutionStatus, InstitutionType } from '../types';

export const INSTITUTION_TYPE_OPTIONS: ReadonlyArray<{ value: InstitutionType; label: string }> = [
  { value: 'ENGINEERING_COLLEGE', label: 'Engineering' },
  { value: 'ARTS_SCIENCE_COLLEGE', label: 'Arts & Science' },
  { value: 'MEDICAL_INSTITUTE', label: 'Medical' },
  { value: 'POLYTECHNIC', label: 'Polytechnic' },
  { value: 'UNIVERSITY', label: 'University' },
  { value: 'BUSINESS_SCHOOL', label: 'Business School' },
  { value: 'LAW_COLLEGE', label: 'Law' },
  { value: 'DESIGN_ARCHITECTURE', label: 'Design & Architecture' },
];

export const INDIAN_STATES_AND_UTS: readonly string[] = [
  'Tamil Nadu',
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman & Nicobar Islands',
  'Chandigarh',
  'Dadra & Nagar Haveli and Daman & Diu',
  'Delhi',
  'Jammu & Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
];

export function formatInstitutionType(type: InstitutionType): string {
  return INSTITUTION_TYPE_OPTIONS.find((opt) => opt.value === type)?.label ?? type.replace(/_/g, ' ');
}

export function formatInstitutionStatus(status: InstitutionStatus): string {
  switch (status) {
    case 'VERIFIED':
      return 'Verified';
    case 'PENDING':
      return 'Pending Verification';
    case 'UNDER_REVIEW':
      return 'Under Review';
    case 'REJECTED':
      return 'Rejected';
    case 'SUSPENDED':
      return 'Suspended';
  }
}
