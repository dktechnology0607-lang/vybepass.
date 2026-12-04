import type { Institution, InstitutionDepartment, InstitutionType } from './types.ts';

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

interface SeedInstitutionEntry {
  id: string;
  name: string;
  shortCode: string;
  type: InstitutionType;
  district: string;
  city: string;
  state: string;
  domain: string;
  website?: string;
}

const CATALOG: SeedInstitutionEntry[] = [
  // ================= TAMIL NADU (EXTENSIVE COVERAGE) =================
  { id: 'inst-tn-anna', name: 'Anna University (CEG Campus)', shortCode: 'AU-CEG', type: 'UNIVERSITY', district: 'Chennai', city: 'Chennai', state: 'Tamil Nadu', domain: 'annauniv.edu' },
  { id: 'inst-tn-iitm', name: 'Indian Institute of Technology Madras', shortCode: 'IITM', type: 'ENGINEERING_COLLEGE', district: 'Chennai', city: 'Chennai', state: 'Tamil Nadu', domain: 'iitm.ac.in' },
  { id: 'inst-tn-nitt', name: 'National Institute of Technology Tiruchirappalli', shortCode: 'NITT', type: 'ENGINEERING_COLLEGE', district: 'Tiruchirappalli', city: 'Tiruchirappalli', state: 'Tamil Nadu', domain: 'nitt.edu' },
  { id: 'inst-tn-psgtech', name: 'PSG College of Technology', shortCode: 'PSGTECH', type: 'ENGINEERING_COLLEGE', district: 'Coimbatore', city: 'Coimbatore', state: 'Tamil Nadu', domain: 'psgtech.edu' },
  { id: 'inst-tn-ssn', name: 'Sri Sivasubramaniya Nadar College of Engineering', shortCode: 'SSN', type: 'ENGINEERING_COLLEGE', district: 'Chengalpattu', city: 'Chennai', state: 'Tamil Nadu', domain: 'ssn.edu.in' },
  { id: 'inst-tn-vit', name: 'Vellore Institute of Technology', shortCode: 'VIT-VLR', type: 'UNIVERSITY', district: 'Vellore', city: 'Vellore', state: 'Tamil Nadu', domain: 'vit.ac.in' },
  { id: 'inst-tn-srm', name: 'SRM Institute of Science and Technology', shortCode: 'SRMIST', type: 'UNIVERSITY', district: 'Chengalpattu', city: 'Kattankulathur', state: 'Tamil Nadu', domain: 'srmist.edu.in' },
  { id: 'inst-tn-amrita', name: 'Amrita Vishwa Vidyapeetham', shortCode: 'AMRITA-CBE', type: 'UNIVERSITY', district: 'Coimbatore', city: 'Coimbatore', state: 'Tamil Nadu', domain: 'amrita.edu' },
  { id: 'inst-tn-loyola', name: 'Loyola College', shortCode: 'LOYOLA-CHN', type: 'ARTS_SCIENCE_COLLEGE', district: 'Chennai', city: 'Chennai', state: 'Tamil Nadu', domain: 'loyolacollege.edu' },
  { id: 'inst-tn-mcc', name: 'Madras Christian College', shortCode: 'MCC-CHN', type: 'ARTS_SCIENCE_COLLEGE', district: 'Chengalpattu', city: 'Tambaram', state: 'Tamil Nadu', domain: 'mcc.edu.in' },
  { id: 'inst-tn-presidency', name: 'Presidency College', shortCode: 'PRES-CHN', type: 'ARTS_SCIENCE_COLLEGE', district: 'Chennai', city: 'Chennai', state: 'Tamil Nadu', domain: 'presidencycollegechennai.ac.in' },
  { id: 'inst-tn-stella', name: 'Stella Maris College', shortCode: 'SMC-CHN', type: 'ARTS_SCIENCE_COLLEGE', district: 'Chennai', city: 'Chennai', state: 'Tamil Nadu', domain: 'stellamariscollege.edu.in' },
  { id: 'inst-tn-ethiraj', name: 'Ethiraj College for Women', shortCode: 'ECW-CHN', type: 'ARTS_SCIENCE_COLLEGE', district: 'Chennai', city: 'Chennai', state: 'Tamil Nadu', domain: 'ethirajcollege.edu.in' },
  { id: 'inst-tn-tce', name: 'Thiagarajar College of Engineering', shortCode: 'TCE-MDU', type: 'ENGINEERING_COLLEGE', district: 'Madurai', city: 'Madurai', state: 'Tamil Nadu', domain: 'tce.edu' },
  { id: 'inst-tn-cit', name: 'Coimbatore Institute of Technology', shortCode: 'CIT-CBE', type: 'ENGINEERING_COLLEGE', district: 'Coimbatore', city: 'Coimbatore', state: 'Tamil Nadu', domain: 'cit.edu.in' },
  { id: 'inst-tn-kct', name: 'Kumaraguru College of Technology', shortCode: 'KCT-CBE', type: 'ENGINEERING_COLLEGE', district: 'Coimbatore', city: 'Coimbatore', state: 'Tamil Nadu', domain: 'kct.ac.in' },
  { id: 'inst-tn-gct', name: 'Government College of Technology', shortCode: 'GCT-CBE', type: 'ENGINEERING_COLLEGE', district: 'Coimbatore', city: 'Coimbatore', state: 'Tamil Nadu', domain: 'gct.ac.in' },
  { id: 'inst-tn-sastra', name: 'SASTRA Deemed University', shortCode: 'SASTRA', type: 'UNIVERSITY', district: 'Thanjavur', city: 'Thanjavur', state: 'Tamil Nadu', domain: 'sastra.edu' },
  { id: 'inst-tn-mit', name: 'Madras Institute of Technology (Anna University)', shortCode: 'MIT-AU', type: 'ENGINEERING_COLLEGE', district: 'Chengalpattu', city: 'Chromepet', state: 'Tamil Nadu', domain: 'mitindia.edu' },
  { id: 'inst-tn-mmc', name: 'Madras Medical College', shortCode: 'MMC-CHN', type: 'MEDICAL_INSTITUTE', district: 'Chennai', city: 'Chennai', state: 'Tamil Nadu', domain: 'tnmgrmu.ac.in' },
  { id: 'inst-tn-stanley', name: 'Stanley Medical College', shortCode: 'SMC-MED', type: 'MEDICAL_INSTITUTE', district: 'Chennai', city: 'Chennai', state: 'Tamil Nadu', domain: 'stanleymedicalcollege.in' },
  { id: 'inst-tn-cmc', name: 'Christian Medical College Vellore', shortCode: 'CMC-VLR', type: 'MEDICAL_INSTITUTE', district: 'Vellore', city: 'Vellore', state: 'Tamil Nadu', domain: 'cmch-vellore.edu' },
  { id: 'inst-tn-madura-med', name: 'Madurai Medical College', shortCode: 'MDMC', type: 'MEDICAL_INSTITUTE', district: 'Madurai', city: 'Madurai', state: 'Tamil Nadu', domain: 'mdmc.ac.in' },
  { id: 'inst-tn-cbe-med', name: 'Coimbatore Medical College', shortCode: 'CMC-CBE', type: 'MEDICAL_INSTITUTE', district: 'Coimbatore', city: 'Coimbatore', state: 'Tamil Nadu', domain: 'coimbatoremedicalcollege.edu.in' },
  { id: 'inst-tn-cpt', name: 'Central Polytechnic College Tharamani', shortCode: 'CPT-CHN', type: 'POLYTECHNIC', district: 'Chennai', city: 'Chennai', state: 'Tamil Nadu', domain: 'cpt.ac.in' },
  { id: 'inst-tn-psgpoly', name: 'PSG Polytechnic College', shortCode: 'PSGPOLY', type: 'POLYTECHNIC', district: 'Coimbatore', city: 'Coimbatore', state: 'Tamil Nadu', domain: 'psgpolytech.ac.in' },
  { id: 'inst-tn-gpc-trichy', name: 'Government Polytechnic College Tiruchirappalli', shortCode: 'GPC-TRY', type: 'POLYTECHNIC', district: 'Tiruchirappalli', city: 'Tiruchirappalli', state: 'Tamil Nadu', domain: 'gpctrichy.ac.in' },
  { id: 'inst-tn-bharathiar', name: 'Bharathiar University', shortCode: 'BU-CBE', type: 'UNIVERSITY', district: 'Coimbatore', city: 'Coimbatore', state: 'Tamil Nadu', domain: 'b-u.ac.in' },
  { id: 'inst-tn-bharathidasan', name: 'Bharathidasan University', shortCode: 'BDU-TRY', type: 'UNIVERSITY', district: 'Tiruchirappalli', city: 'Tiruchirappalli', state: 'Tamil Nadu', domain: 'bdu.ac.in' },
  { id: 'inst-tn-mku', name: 'Madurai Kamaraj University', shortCode: 'MKU', type: 'UNIVERSITY', district: 'Madurai', city: 'Madurai', state: 'Tamil Nadu', domain: 'mkuniversity.ac.in' },
  { id: 'inst-tn-alagappa', name: 'Alagappa University', shortCode: 'ALU-KKI', type: 'UNIVERSITY', district: 'Sivaganga', city: 'Karaikudi', state: 'Tamil Nadu', domain: 'alagappauniversity.ac.in' },
  { id: 'inst-tn-periyar', name: 'Periyar University', shortCode: 'PU-SLM', type: 'UNIVERSITY', district: 'Salem', city: 'Salem', state: 'Tamil Nadu', domain: 'periyaruniversity.ac.in' },
  { id: 'inst-tn-annamalai', name: 'Annamalai University', shortCode: 'AU-CDM', type: 'UNIVERSITY', district: 'Cuddalore', city: 'Chidambaram', state: 'Tamil Nadu', domain: 'annamalaiuniversity.ac.in' },
  { id: 'inst-tn-kongu', name: 'Kongu Engineering College', shortCode: 'KEC-ERD', type: 'ENGINEERING_COLLEGE', district: 'Erode', city: 'Perundurai', state: 'Tamil Nadu', domain: 'kongu.ac.in' },
  { id: 'inst-tn-bannari', name: 'Bannari Amman Institute of Technology', shortCode: 'BIT-ERD', type: 'ENGINEERING_COLLEGE', district: 'Erode', city: 'Sathyamangalam', state: 'Tamil Nadu', domain: 'bitsathy.ac.in' },
  { id: 'inst-tn-mepco', name: 'Mepco Schlenk Engineering College', shortCode: 'MSEC-SVK', type: 'ENGINEERING_COLLEGE', district: 'Virudhunagar', city: 'Sivakasi', state: 'Tamil Nadu', domain: 'mepcoeng.ac.in' },
  { id: 'inst-tn-kalasalingam', name: 'Kalasalingam Academy of Research and Education', shortCode: 'KARE', type: 'UNIVERSITY', district: 'Virudhunagar', city: 'Krishnankoil', state: 'Tamil Nadu', domain: 'kalasalingam.ac.in' },
  { id: 'inst-tn-karunya', name: 'Karunya Institute of Technology and Sciences', shortCode: 'KITS-CBE', type: 'UNIVERSITY', district: 'Coimbatore', city: 'Coimbatore', state: 'Tamil Nadu', domain: 'karunya.edu' },
  { id: 'inst-tn-psgcas', name: 'PSG College of Arts & Science', shortCode: 'PSGCAS', type: 'ARTS_SCIENCE_COLLEGE', district: 'Coimbatore', city: 'Coimbatore', state: 'Tamil Nadu', domain: 'psgcas.ac.in' },
  { id: 'inst-tn-stjosephs-try', name: "St. Joseph's College Tiruchirappalli", shortCode: 'SJC-TRY', type: 'ARTS_SCIENCE_COLLEGE', district: 'Tiruchirappalli', city: 'Tiruchirappalli', state: 'Tamil Nadu', domain: 'sjctni.edu' },
  { id: 'inst-tn-american-mdu', name: 'The American College Madurai', shortCode: 'ACM-MDU', type: 'ARTS_SCIENCE_COLLEGE', district: 'Madurai', city: 'Madurai', state: 'Tamil Nadu', domain: 'americancollege.edu.in' },
  { id: 'inst-tn-tnnlu', name: 'Tamil Nadu National Law University', shortCode: 'TNNLU', type: 'LAW_COLLEGE', district: 'Tiruchirappalli', city: 'Tiruchirappalli', state: 'Tamil Nadu', domain: 'tnnlu.ac.in' },
  { id: 'inst-tn-nift', name: 'NIFT Chennai', shortCode: 'NIFT-CHN', type: 'DESIGN_ARCHITECTURE', district: 'Chennai', city: 'Chennai', state: 'Tamil Nadu', domain: 'nift.ac.in' },
  { id: 'inst-tn-iimt', name: 'IIM Tiruchirappalli', shortCode: 'IIMT', type: 'BUSINESS_SCHOOL', district: 'Tiruchirappalli', city: 'Tiruchirappalli', state: 'Tamil Nadu', domain: 'iimtrichy.ac.in' },

  // ================= ALL OTHER INDIAN STATES & UNION TERRITORIES =================
  // Andhra Pradesh
  { id: 'inst-ap-au', name: 'Andhra University', shortCode: 'AU-VIZAG', type: 'UNIVERSITY', district: 'Visakhapatnam', city: 'Visakhapatnam', state: 'Andhra Pradesh', domain: 'andhrauniversity.edu.in' },
  { id: 'inst-ap-iittp', name: 'IIT Tirupati', shortCode: 'IITTP', type: 'ENGINEERING_COLLEGE', district: 'Tirupati', city: 'Tirupati', state: 'Andhra Pradesh', domain: 'iittp.ac.in' },
  { id: 'inst-ap-svu', name: 'Sri Venkateswara University', shortCode: 'SVU-TPT', type: 'UNIVERSITY', district: 'Tirupati', city: 'Tirupati', state: 'Andhra Pradesh', domain: 'svuniversity.edu.in' },

  // Arunachal Pradesh
  { id: 'inst-ar-nitap', name: 'NIT Arunachal Pradesh', shortCode: 'NITAP', type: 'ENGINEERING_COLLEGE', district: 'Papum Pare', city: 'Jote', state: 'Arunachal Pradesh', domain: 'nitap.ac.in' },
  { id: 'inst-ar-rgu', name: 'Rajiv Gandhi University', shortCode: 'RGU-AR', type: 'UNIVERSITY', district: 'Papum Pare', city: 'Doimukh', state: 'Arunachal Pradesh', domain: 'rgu.ac.in' },

  // Assam
  { id: 'inst-as-iitg', name: 'IIT Guwahati', shortCode: 'IITG', type: 'ENGINEERING_COLLEGE', district: 'Kamrup', city: 'Guwahati', state: 'Assam', domain: 'iitg.ac.in' },
  { id: 'inst-as-nits', name: 'NIT Silchar', shortCode: 'NITS', type: 'ENGINEERING_COLLEGE', district: 'Cachar', city: 'Silchar', state: 'Assam', domain: 'nits.ac.in' },
  { id: 'inst-as-gu', name: 'Gauhati University', shortCode: 'GU-ASM', type: 'UNIVERSITY', district: 'Kamrup Metropolitan', city: 'Guwahati', state: 'Assam', domain: 'gauhati.ac.in' },

  // Bihar
  { id: 'inst-br-iitp', name: 'IIT Patna', shortCode: 'IITP', type: 'ENGINEERING_COLLEGE', district: 'Patna', city: 'Bihta', state: 'Bihar', domain: 'iitp.ac.in' },
  { id: 'inst-br-nitp', name: 'NIT Patna', shortCode: 'NITP', type: 'ENGINEERING_COLLEGE', district: 'Patna', city: 'Patna', state: 'Bihar', domain: 'nitp.ac.in' },
  { id: 'inst-br-patna-u', name: 'Patna University', shortCode: 'PU-PAT', type: 'UNIVERSITY', district: 'Patna', city: 'Patna', state: 'Bihar', domain: 'pup.ac.in' },

  // Chhattisgarh
  { id: 'inst-cg-nitrr', name: 'NIT Raipur', shortCode: 'NITRR', type: 'ENGINEERING_COLLEGE', district: 'Raipur', city: 'Raipur', state: 'Chhattisgarh', domain: 'nitrr.ac.in' },
  { id: 'inst-cg-iitbh', name: 'IIT Bhilai', shortCode: 'IITBH', type: 'ENGINEERING_COLLEGE', district: 'Durg', city: 'Bhilai', state: 'Chhattisgarh', domain: 'iitbhilai.ac.in' },

  // Goa
  { id: 'inst-ga-bits', name: 'BITS Pilani K K Birla Goa Campus', shortCode: 'BITS-GOA', type: 'ENGINEERING_COLLEGE', district: 'South Goa', city: 'Zuarinagar', state: 'Goa', domain: 'goa.bits-pilani.ac.in' },
  { id: 'inst-ga-goau', name: 'Goa University', shortCode: 'GU-GOA', type: 'UNIVERSITY', district: 'North Goa', city: 'Taleigao', state: 'Goa', domain: 'unigoa.ac.in' },

  // Gujarat
  { id: 'inst-gj-iitgn', name: 'IIT Gandhinagar', shortCode: 'IITGN', type: 'ENGINEERING_COLLEGE', district: 'Gandhinagar', city: 'Gandhinagar', state: 'Gujarat', domain: 'iitgn.ac.in' },
  { id: 'inst-gj-svnit', name: 'Sardar Vallabhbhai NIT Surat', shortCode: 'SVNIT', type: 'ENGINEERING_COLLEGE', district: 'Surat', city: 'Surat', state: 'Gujarat', domain: 'svnit.ac.in' },
  { id: 'inst-gj-iima', name: 'IIM Ahmedabad', shortCode: 'IIMA', type: 'BUSINESS_SCHOOL', district: 'Ahmedabad', city: 'Ahmedabad', state: 'Gujarat', domain: 'iima.ac.in' },
  { id: 'inst-gj-nid', name: 'National Institute of Design Ahmedabad', shortCode: 'NID-AHD', type: 'DESIGN_ARCHITECTURE', district: 'Ahmedabad', city: 'Ahmedabad', state: 'Gujarat', domain: 'nid.edu' },

  // Haryana
  { id: 'inst-hr-nitkkr', name: 'NIT Kurukshetra', shortCode: 'NITKKR', type: 'ENGINEERING_COLLEGE', district: 'Kurukshetra', city: 'Kurukshetra', state: 'Haryana', domain: 'nitkkr.ac.in' },
  { id: 'inst-hr-ashoka', name: 'Ashoka University', shortCode: 'ASHOKA', type: 'UNIVERSITY', district: 'Sonipat', city: 'Sonipat', state: 'Haryana', domain: 'ashoka.edu.in' },

  // Himachal Pradesh
  { id: 'inst-hp-iitmandi', name: 'IIT Mandi', shortCode: 'IITMD', type: 'ENGINEERING_COLLEGE', district: 'Mandi', city: 'Mandi', state: 'Himachal Pradesh', domain: 'iitmandi.ac.in' },
  { id: 'inst-hp-nith', name: 'NIT Hamirpur', shortCode: 'NITH', type: 'ENGINEERING_COLLEGE', district: 'Hamirpur', city: 'Hamirpur', state: 'Himachal Pradesh', domain: 'nith.ac.in' },

  // Jharkhand
  { id: 'inst-jh-iitism', name: 'IIT (ISM) Dhanbad', shortCode: 'IIT-ISM', type: 'ENGINEERING_COLLEGE', district: 'Dhanbad', city: 'Dhanbad', state: 'Jharkhand', domain: 'iitism.ac.in' },
  { id: 'inst-jh-bitmesra', name: 'Birla Institute of Technology Mesra', shortCode: 'BIT-MESRA', type: 'ENGINEERING_COLLEGE', district: 'Ranchi', city: 'Ranchi', state: 'Jharkhand', domain: 'bitmesra.ac.in' },
  { id: 'inst-jh-xlri', name: 'XLRI Xavier School of Management', shortCode: 'XLRI', type: 'BUSINESS_SCHOOL', district: 'East Singhbhum', city: 'Jamshedpur', state: 'Jharkhand', domain: 'xlri.ac.in' },

  // Karnataka
  { id: 'inst-ka-iisc', name: 'Indian Institute of Science Bengaluru', shortCode: 'IISC', type: 'UNIVERSITY', district: 'Bengaluru Urban', city: 'Bengaluru', state: 'Karnataka', domain: 'iisc.ac.in' },
  { id: 'inst-ka-nitk', name: 'NIT Karnataka Surathkal', shortCode: 'NITK', type: 'ENGINEERING_COLLEGE', district: 'Dakshina Kannada', city: 'Mangaluru', state: 'Karnataka', domain: 'nitk.ac.in' },
  { id: 'inst-ka-rvce', name: 'RV College of Engineering', shortCode: 'RVCE', type: 'ENGINEERING_COLLEGE', district: 'Bengaluru Urban', city: 'Bengaluru', state: 'Karnataka', domain: 'rvce.edu.in' },
  { id: 'inst-ka-christ', name: 'Christ University', shortCode: 'CHRIST-BLR', type: 'UNIVERSITY', district: 'Bengaluru Urban', city: 'Bengaluru', state: 'Karnataka', domain: 'christuniversity.in' },
  { id: 'inst-ka-manipal', name: 'Manipal Academy of Higher Education', shortCode: 'MAHE', type: 'UNIVERSITY', district: 'Udupi', city: 'Manipal', state: 'Karnataka', domain: 'manipal.edu' },
  { id: 'inst-ka-iimb', name: 'IIM Bangalore', shortCode: 'IIMB', type: 'BUSINESS_SCHOOL', district: 'Bengaluru Urban', city: 'Bengaluru', state: 'Karnataka', domain: 'iimb.ac.in' },
  { id: 'inst-ka-nlsiu', name: 'National Law School of India University', shortCode: 'NLSIU', type: 'LAW_COLLEGE', district: 'Bengaluru Urban', city: 'Bengaluru', state: 'Karnataka', domain: 'nls.ac.in' },

  // Kerala
  { id: 'inst-kl-nitc', name: 'NIT Calicut', shortCode: 'NITC', type: 'ENGINEERING_COLLEGE', district: 'Kozhikode', city: 'Kozhikode', state: 'Kerala', domain: 'nitc.ac.in' },
  { id: 'inst-kl-cet', name: 'College of Engineering Trivandrum', shortCode: 'CET-TVM', type: 'ENGINEERING_COLLEGE', district: 'Thiruvananthapuram', city: 'Thiruvananthapuram', state: 'Kerala', domain: 'cet.ac.in' },
  { id: 'inst-kl-cusat', name: 'Cochin University of Science and Technology', shortCode: 'CUSAT', type: 'UNIVERSITY', district: 'Ernakulam', city: 'Kochi', state: 'Kerala', domain: 'cusat.ac.in' },
  { id: 'inst-kl-iimk', name: 'IIM Kozhikode', shortCode: 'IIMK', type: 'BUSINESS_SCHOOL', district: 'Kozhikode', city: 'Kozhikode', state: 'Kerala', domain: 'iimk.ac.in' },

  // Madhya Pradesh
  { id: 'inst-mp-iiti', name: 'IIT Indore', shortCode: 'IITI', type: 'ENGINEERING_COLLEGE', district: 'Indore', city: 'Indore', state: 'Madhya Pradesh', domain: 'iiti.ac.in' },
  { id: 'inst-mp-manit', name: 'Maulana Azad NIT Bhopal', shortCode: 'MANIT', type: 'ENGINEERING_COLLEGE', district: 'Bhopal', city: 'Bhopal', state: 'Madhya Pradesh', domain: 'manit.ac.in' },

  // Maharashtra
  { id: 'inst-mh-iitb', name: 'IIT Bombay', shortCode: 'IITB', type: 'ENGINEERING_COLLEGE', district: 'Mumbai Suburban', city: 'Mumbai', state: 'Maharashtra', domain: 'iitb.ac.in' },
  { id: 'inst-mh-coep', name: 'COEP Technological University', shortCode: 'COEP', type: 'UNIVERSITY', district: 'Pune', city: 'Pune', state: 'Maharashtra', domain: 'coeptech.ac.in' },
  { id: 'inst-mh-vjti', name: 'Veermata Jijabai Technological Institute', shortCode: 'VJTI', type: 'ENGINEERING_COLLEGE', district: 'Mumbai City', city: 'Mumbai', state: 'Maharashtra', domain: 'vjti.ac.in' },
  { id: 'inst-mh-xaviers', name: "St. Xavier's College Mumbai", shortCode: 'SXC-MUM', type: 'ARTS_SCIENCE_COLLEGE', district: 'Mumbai City', city: 'Mumbai', state: 'Maharashtra', domain: 'xaviers.edu' },
  { id: 'inst-mh-fergusson', name: 'Fergusson College Pune', shortCode: 'FC-PUNE', type: 'ARTS_SCIENCE_COLLEGE', district: 'Pune', city: 'Pune', state: 'Maharashtra', domain: 'fergusson.edu' },
  { id: 'inst-mh-kem', name: 'Seth GS Medical College & KEM Hospital', shortCode: 'GSMC-MUM', type: 'MEDICAL_INSTITUTE', district: 'Mumbai City', city: 'Mumbai', state: 'Maharashtra', domain: 'kem.edu' },

  // Manipur
  { id: 'inst-mn-nitmn', name: 'NIT Manipur', shortCode: 'NITMN', type: 'ENGINEERING_COLLEGE', district: 'Imphal West', city: 'Imphal', state: 'Manipur', domain: 'nitmanipur.ac.in' },
  { id: 'inst-mn-mu', name: 'Manipur University', shortCode: 'MU-IMP', type: 'UNIVERSITY', district: 'Imphal West', city: 'Imphal', state: 'Manipur', domain: 'manipuruniv.ac.in' },

  // Meghalaya
  { id: 'inst-ml-nitm', name: 'NIT Meghalaya', shortCode: 'NITM', type: 'ENGINEERING_COLLEGE', district: 'East Khasi Hills', city: 'Shillong', state: 'Meghalaya', domain: 'nitm.ac.in' },
  { id: 'inst-ml-iimshl', name: 'IIM Shillong', shortCode: 'IIMSHL', type: 'BUSINESS_SCHOOL', district: 'East Khasi Hills', city: 'Shillong', state: 'Meghalaya', domain: 'iimshillong.ac.in' },

  // Mizoram
  { id: 'inst-mz-nitmz', name: 'NIT Mizoram', shortCode: 'NITMZ', type: 'ENGINEERING_COLLEGE', district: 'Aizawl', city: 'Aizawl', state: 'Mizoram', domain: 'nitmz.ac.in' },
  { id: 'inst-mz-mzu', name: 'Mizoram University', shortCode: 'MZU', type: 'UNIVERSITY', district: 'Aizawl', city: 'Aizawl', state: 'Mizoram', domain: 'mzu.edu.in' },

  // Nagaland
  { id: 'inst-nl-nitn', name: 'NIT Nagaland', shortCode: 'NITN', type: 'ENGINEERING_COLLEGE', district: 'Chümoukedima', city: 'Dimapur', state: 'Nagaland', domain: 'nitnagaland.ac.in' },
  { id: 'inst-nl-nu', name: 'Nagaland University', shortCode: 'NU-NAG', type: 'UNIVERSITY', district: 'Zunheboto', city: 'Lumami', state: 'Nagaland', domain: 'nagalanduniversity.ac.in' },

  // Odisha
  { id: 'inst-od-nitr', name: 'NIT Rourkela', shortCode: 'NITRKL', type: 'ENGINEERING_COLLEGE', district: 'Sundargarh', city: 'Rourkela', state: 'Odisha', domain: 'nitrkl.ac.in' },
  { id: 'inst-od-iitbbs', name: 'IIT Bhubaneswar', shortCode: 'IITBBS', type: 'ENGINEERING_COLLEGE', district: 'Khordha', city: 'Bhubaneswar', state: 'Odisha', domain: 'iitbbs.ac.in' },
  { id: 'inst-od-kiit', name: 'KIIT Deemed University', shortCode: 'KIIT', type: 'UNIVERSITY', district: 'Khordha', city: 'Bhubaneswar', state: 'Odisha', domain: 'kiit.ac.in' },

  // Punjab
  { id: 'inst-pb-iitrpr', name: 'IIT Ropar', shortCode: 'IITRPR', type: 'ENGINEERING_COLLEGE', district: 'Rupnagar', city: 'Rupnagar', state: 'Punjab', domain: 'iitrpr.ac.in' },
  { id: 'inst-pb-nitj', name: 'Dr B R Ambedkar NIT Jalandhar', shortCode: 'NITJ', type: 'ENGINEERING_COLLEGE', district: 'Jalandhar', city: 'Jalandhar', state: 'Punjab', domain: 'nitj.ac.in' },
  { id: 'inst-pb-thapar', name: 'Thapar Institute of Engineering & Technology', shortCode: 'TIET', type: 'UNIVERSITY', district: 'Patiala', city: 'Patiala', state: 'Punjab', domain: 'thapar.edu' },

  // Rajasthan
  { id: 'inst-rj-bits', name: 'BITS Pilani', shortCode: 'BITS-PIL', type: 'UNIVERSITY', district: 'Jhunjhunu', city: 'Pilani', state: 'Rajasthan', domain: 'pilani.bits-pilani.ac.in' },
  { id: 'inst-rj-mnit', name: 'Malaviya NIT Jaipur', shortCode: 'MNIT-JPR', type: 'ENGINEERING_COLLEGE', district: 'Jaipur', city: 'Jaipur', state: 'Rajasthan', domain: 'mnit.ac.in' },
  { id: 'inst-rj-iitj', name: 'IIT Jodhpur', shortCode: 'IITJ', type: 'ENGINEERING_COLLEGE', district: 'Jodhpur', city: 'Jodhpur', state: 'Rajasthan', domain: 'iitj.ac.in' },

  // Sikkim
  { id: 'inst-sk-nitskm', name: 'NIT Sikkim', shortCode: 'NITSKM', type: 'ENGINEERING_COLLEGE', district: 'Namchi', city: 'Ravangla', state: 'Sikkim', domain: 'nitsikkim.ac.in' },
  { id: 'inst-sk-smu', name: 'Sikkim Manipal University', shortCode: 'SMU-SKM', type: 'UNIVERSITY', district: 'Gangtok', city: 'Gangtok', state: 'Sikkim', domain: 'smu.edu.in' },

  // Telangana
  { id: 'inst-ts-iith', name: 'IIT Hyderabad', shortCode: 'IITH', type: 'ENGINEERING_COLLEGE', district: 'Sangareddy', city: 'Hyderabad', state: 'Telangana', domain: 'iith.ac.in' },
  { id: 'inst-ts-iiith', name: 'IIIT Hyderabad', shortCode: 'IIITH', type: 'UNIVERSITY', district: 'Hyderabad', city: 'Hyderabad', state: 'Telangana', domain: 'iiit.ac.in' },
  { id: 'inst-ts-nitw', name: 'NIT Warangal', shortCode: 'NITW', type: 'ENGINEERING_COLLEGE', district: 'Hanamkonda', city: 'Warangal', state: 'Telangana', domain: 'nitw.ac.in' },
  { id: 'inst-ts-osmania', name: 'Osmania University', shortCode: 'OU-HYD', type: 'UNIVERSITY', district: 'Hyderabad', city: 'Hyderabad', state: 'Telangana', domain: 'osmania.ac.in' },

  // Tripura
  { id: 'inst-tr-nita', name: 'NIT Agartala', shortCode: 'NITA', type: 'ENGINEERING_COLLEGE', district: 'West Tripura', city: 'Agartala', state: 'Tripura', domain: 'nita.ac.in' },
  { id: 'inst-tr-tu', name: 'Tripura University', shortCode: 'TU-AGT', type: 'UNIVERSITY', district: 'West Tripura', city: 'Agartala', state: 'Tripura', domain: 'tripurauniv.ac.in' },

  // Uttar Pradesh
  { id: 'inst-up-iitk', name: 'IIT Kanpur', shortCode: 'IITK', type: 'ENGINEERING_COLLEGE', district: 'Kanpur Nagar', city: 'Kanpur', state: 'Uttar Pradesh', domain: 'iitk.ac.in' },
  { id: 'inst-up-iitbhu', name: 'IIT (BHU) Varanasi', shortCode: 'IITBHU', type: 'ENGINEERING_COLLEGE', district: 'Varanasi', city: 'Varanasi', state: 'Uttar Pradesh', domain: 'iitbhu.ac.in' },
  { id: 'inst-up-mnnit', name: 'Motilal Nehru NIT Allahabad', shortCode: 'MNNIT', type: 'ENGINEERING_COLLEGE', district: 'Prayagraj', city: 'Prayagraj', state: 'Uttar Pradesh', domain: 'mnnit.ac.in' },
  { id: 'inst-up-amu', name: 'Aligarh Muslim University', shortCode: 'AMU', type: 'UNIVERSITY', district: 'Aligarh', city: 'Aligarh', state: 'Uttar Pradesh', domain: 'amu.ac.in' },
  { id: 'inst-up-iiml', name: 'IIM Lucknow', shortCode: 'IIML', type: 'BUSINESS_SCHOOL', district: 'Lucknow', city: 'Lucknow', state: 'Uttar Pradesh', domain: 'iiml.ac.in' },

  // Uttarakhand
  { id: 'inst-uk-iitr', name: 'IIT Roorkee', shortCode: 'IITR', type: 'ENGINEERING_COLLEGE', district: 'Haridwar', city: 'Roorkee', state: 'Uttarakhand', domain: 'iitr.ac.in' },
  { id: 'inst-uk-nituk', name: 'NIT Uttarakhand', shortCode: 'NITUK', type: 'ENGINEERING_COLLEGE', district: 'Pauri Garhwal', city: 'Srinagar', state: 'Uttarakhand', domain: 'nituk.ac.in' },

  // West Bengal
  { id: 'inst-wb-iitkgp', name: 'IIT Kharagpur', shortCode: 'IITKGP', type: 'ENGINEERING_COLLEGE', district: 'Paschim Medinipur', city: 'Kharagpur', state: 'West Bengal', domain: 'iitkgp.ac.in' },
  { id: 'inst-wb-ju', name: 'Jadavpur University', shortCode: 'JU-KOL', type: 'UNIVERSITY', district: 'Kolkata', city: 'Kolkata', state: 'West Bengal', domain: 'jadavpuruniversity.in' },
  { id: 'inst-wb-presidency', name: 'Presidency University Kolkata', shortCode: 'PRES-KOL', type: 'UNIVERSITY', district: 'Kolkata', city: 'Kolkata', state: 'West Bengal', domain: 'presiuniv.ac.in' },
  { id: 'inst-wb-iimc', name: 'IIM Calcutta', shortCode: 'IIMC', type: 'BUSINESS_SCHOOL', district: 'South 24 Parganas', city: 'Kolkata', state: 'West Bengal', domain: 'iimcal.ac.in' },

  // Union Territories
  { id: 'inst-an-dbrait', name: 'Dr B R Ambedkar Institute of Technology Port Blair', shortCode: 'DBRAIT', type: 'POLYTECHNIC', district: 'South Andaman', city: 'Port Blair', state: 'Andaman & Nicobar Islands', domain: 'dbrait.edu.in' },
  { id: 'inst-ch-pec', name: 'Punjab Engineering College Chandigarh', shortCode: 'PEC-CHD', type: 'ENGINEERING_COLLEGE', district: 'Chandigarh', city: 'Chandigarh', state: 'Chandigarh', domain: 'pec.ac.in' },
  { id: 'inst-ch-pu', name: 'Panjab University', shortCode: 'PU-CHD', type: 'UNIVERSITY', district: 'Chandigarh', city: 'Chandigarh', state: 'Chandigarh', domain: 'puchd.ac.in' },
  { id: 'inst-dn-gecdaman', name: 'Government Polytechnic Daman', shortCode: 'GPD-DD', type: 'POLYTECHNIC', district: 'Daman', city: 'Daman', state: 'Dadra & Nagar Haveli and Daman & Diu', domain: 'gpdaman.ac.in' },
  { id: 'inst-dl-iitd', name: 'IIT Delhi', shortCode: 'IITD', type: 'ENGINEERING_COLLEGE', district: 'South Delhi', city: 'New Delhi', state: 'Delhi', domain: 'iitd.ac.in' },
  { id: 'inst-dl-du', name: 'University of Delhi (North Campus)', shortCode: 'DU', type: 'UNIVERSITY', district: 'North Delhi', city: 'New Delhi', state: 'Delhi', domain: 'du.ac.in' },
  { id: 'inst-dl-dtu', name: 'Delhi Technological University', shortCode: 'DTU', type: 'ENGINEERING_COLLEGE', district: 'North West Delhi', city: 'New Delhi', state: 'Delhi', domain: 'dtu.ac.in' },
  { id: 'inst-dl-aiims', name: 'All India Institute of Medical Sciences New Delhi', shortCode: 'AIIMS-DEL', type: 'MEDICAL_INSTITUTE', district: 'New Delhi', city: 'New Delhi', state: 'Delhi', domain: 'aiims.edu' },
  { id: 'inst-dl-srcc', name: 'Shri Ram College of Commerce', shortCode: 'SRCC', type: 'ARTS_SCIENCE_COLLEGE', district: 'North Delhi', city: 'New Delhi', state: 'Delhi', domain: 'srcc.edu' },
  { id: 'inst-jk-nitsri', name: 'NIT Srinagar', shortCode: 'NITSRI', type: 'ENGINEERING_COLLEGE', district: 'Srinagar', city: 'Srinagar', state: 'Jammu & Kashmir', domain: 'nitsri.ac.in' },
  { id: 'inst-jk-iitjmu', name: 'IIT Jammu', shortCode: 'IITJMU', type: 'ENGINEERING_COLLEGE', district: 'Jammu', city: 'Jammu', state: 'Jammu & Kashmir', domain: 'iitjammu.ac.in' },
  { id: 'inst-la-uol', name: 'University of Ladakh', shortCode: 'UOL-LEH', type: 'UNIVERSITY', district: 'Leh', city: 'Leh', state: 'Ladakh', domain: 'uol.ac.in' },
  { id: 'inst-ld-calicut-kvt', name: 'Calicut University Centre Kavaratti', shortCode: 'CUCK-LD', type: 'ARTS_SCIENCE_COLLEGE', district: 'Lakshadweep', city: 'Kavaratti', state: 'Lakshadweep', domain: 'uoc.ac.in' },
  { id: 'inst-py-nitpy', name: 'NIT Puducherry', shortCode: 'NITPY', type: 'ENGINEERING_COLLEGE', district: 'Karaikal', city: 'Karaikal', state: 'Puducherry', domain: 'nitpy.ac.in' },
  { id: 'inst-py-pu', name: 'Pondicherry University', shortCode: 'PU-PY', type: 'UNIVERSITY', district: 'Puducherry', city: 'Puducherry', state: 'Puducherry', domain: 'pondiuni.edu.in' },
  { id: 'inst-py-jipmer', name: 'JIPMER Puducherry', shortCode: 'JIPMER', type: 'MEDICAL_INSTITUTE', district: 'Puducherry', city: 'Puducherry', state: 'Puducherry', domain: 'jipmer.edu.in' },
];

export function defaultDepartmentsForInstitution(
  institutionId: string,
  type: InstitutionType,
): InstitutionDepartment[] {
  if (type === 'MEDICAL_INSTITUTE') {
    return [
      { id: `${institutionId}-mbbs`, institutionId, name: 'Medicine & Surgery (MBBS)', code: 'MBBS', headName: 'Dean of Medicine' },
      { id: `${institutionId}-ahs`, institutionId, name: 'Allied Health Sciences', code: 'AHS', headName: 'Head of Allied Health' },
    ];
  }
  if (type === 'ARTS_SCIENCE_COLLEGE') {
    return [
      { id: `${institutionId}-cs`, institutionId, name: 'Computer Science & Applications', code: 'BCA/CS', headName: 'Department Chair' },
      { id: `${institutionId}-com`, institutionId, name: 'Commerce & Economics', code: 'BCOM', headName: 'Department Chair' },
      { id: `${institutionId}-hum`, institutionId, name: 'Humanities & Visual Communication', code: 'ARTS', headName: 'Department Chair' },
    ];
  }
  if (type === 'POLYTECHNIC') {
    return [
      { id: `${institutionId}-dme`, institutionId, name: 'Diploma in Mechanical Engineering', code: 'DME', headName: 'Principal HOD' },
      { id: `${institutionId}-dcse`, institutionId, name: 'Diploma in Computer Engineering', code: 'DCSE', headName: 'Principal HOD' },
      { id: `${institutionId}-deee`, institutionId, name: 'Diploma in Electrical & Electronics', code: 'DEEE', headName: 'Principal HOD' },
    ];
  }
  if (type === 'BUSINESS_SCHOOL') {
    return [
      { id: `${institutionId}-mba`, institutionId, name: 'Management & Strategy', code: 'MBA', headName: 'Program Chair' },
      { id: `${institutionId}-fin`, institutionId, name: 'Finance & Analytics', code: 'FIN', headName: 'Program Chair' },
    ];
  }
  if (type === 'LAW_COLLEGE') {
    return [
      { id: `${institutionId}-llb`, institutionId, name: 'Integrated Law (BA LLB)', code: 'LLB', headName: 'Dean of Law' },
    ];
  }
  if (type === 'DESIGN_ARCHITECTURE') {
    return [
      { id: `${institutionId}-bdes`, institutionId, name: 'Design & Architecture', code: 'BDES', headName: 'Dean of Design' },
    ];
  }
  // Engineering & Universities
  return [
    { id: `${institutionId}-cse`, institutionId, name: 'Computer Science & Engineering', code: 'CSE', headName: 'Head of CSE' },
    { id: `${institutionId}-ece`, institutionId, name: 'Electronics & Communication', code: 'ECE', headName: 'Head of ECE' },
    { id: `${institutionId}-mech`, institutionId, name: 'Mechanical & Automation', code: 'MECH', headName: 'Head of Mechanical' },
    { id: `${institutionId}-gen`, institutionId, name: 'Science & Humanities', code: 'GEN', headName: 'Academic Dean' },
  ];
}

export function buildAllIndiaCatalog(createdIso: string): {
  institutions: Institution[];
  departments: InstitutionDepartment[];
} {
  const institutions: Institution[] = [];
  const departments: InstitutionDepartment[] = [];

  for (const item of CATALOG) {
    institutions.push({
      id: item.id,
      name: item.name,
      shortCode: item.shortCode,
      type: item.type,
      address: `${item.city}, ${item.district}`,
      district: item.district,
      city: item.city,
      state: item.state,
      website: item.website || `https://${item.domain}`,
      officialEmail: `registrar@${item.domain}`,
      contactPhone: '+91 44 2235 8000',
      authorizedRepName: 'Office of the Registrar',
      authorizedRepTitle: 'Institutional Nodal Officer',
      domain: item.domain,
      status: 'VERIFIED',
      verifiedAt: createdIso,
      createdAt: createdIso,
    });
    departments.push(...defaultDepartmentsForInstitution(item.id, item.type));
  }

  return { institutions, departments };
}
