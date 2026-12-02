#!/usr/bin/env python3
"""Historical photographs for the building cards: what each building looked like before.

The cards already show modern photographs (data/photos.json, tools/gen_photos.py). This adds
photographs taken or published before about 2000 (older is better): views from the school's
catalogues, bulletins and yearbooks, postcards, aerial views, construction views.

How the list was made (November 2026; the open-ended searches are recorded in SEARCHES below
and are not re-run): every file in the Wikimedia Commons categories about the campus, its
buildings and its history, and the files found by the Commons searches, were listed with their
date, licence, description and categories; the Library of Congress was searched the same way.
A photograph is kept for a building only when

  * its own title, description, caption or categories name that building, or a documented
    former name of it (the Academic Building / Administration Building for Tech Tower, the
    Carnegie Library, the Lyman Hall Laboratory of Chemistry, the Electrical Building for the
    Savant Building, the Swann Dormitory, the Joseph Brown Whitehead Memorial Hospital for the
    Chapin Building, the Rockefeller YMCA Building for the Alumni and Faculty House, the
    Mechanical Engineering Building / New Shop for the Coon Building, the A. French Textile
    School, O'Keefe High School, the Georgia Tech Aquatic Center for the Campus Recreation
    Center, Alexander Memorial Coliseum for McCamish Pavilion ...). A general campus view is
    attached to a building only if its caption or categories name that building as shown;
  * it is a photograph (not an engraving, lithograph, map or drawing), of the building rather
    than of people in it;
  * it was taken or published before about 2000, and not more than a year before the building's
    recorded `built` year (tools/data/gt_buildings.json), unless its caption says it shows the
    construction or the building before a rebuilding, or a cited source says the earlier building
    is the same one (see the notes in MANUAL);
  * its licence, as the source states it, is public domain or free (CC0, CC BY, CC BY-SA,
    "No known restrictions on publication").

Those chosen are listed in MANUAL (building id -> photographs, oldest first, at most 5). This
script re-fetches each one's metadata (licence, date, author, image URLs) and writes

    <site>/data/histphotos.json: { building id: [[src, page, credit, licence, year, caption, thumb], ...] }

src is the 1280 px thumbnail (or the original when it is narrower than 1280 px), thumb the 500 px
one (or the original when narrower): both standard Wikimedia thumbnail widths, the only ones it
serves (https://w.wiki/GHai). The image files themselves are not downloaded or checked here
(Wikimedia asks automated clients not to); only the API is used, 50 titles a request, one request
every 3 seconds.
Commons answers with thumbnail URLs on thumb.wikimedia.org; they are written as the same path on
upload.wikimedia.org, the long-standing host for Commons files and their thumbnails.

The year is the one in the source's date field (the earliest, when it gives a range or
"circa"); where that field is empty and the file's own description gives the date, MANUAL
says so ('year' with 'year_note'). Never a guessed year.

Standard library only; slowly (Commons limits how fast one address may ask).
Usage:  python3 tools/gen_histphotos.py [gatech]
"""
import html, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = '3d-spots-history-tool/1.0 (static map research; generic client)'
COMMONS = 'https://commons.wikimedia.org/w/api.php'
GAP = {'commons.wikimedia.org': 3.0, 'www.loc.gov': 1.5}
MAX = 20   # as many as the sources give (owner, 2 December 2026)

# ---------------------------------------------------------------- the searches that were run
SEARCHES = {
    'commons categories (all files, subcategories to depth 4)': [
        'Category:Georgia Institute of Technology buildings', 'Category:History of Georgia Tech',
        'Category:Georgia Tech Blueprint', 'Category:School of Military Aeronautics (Georgia Institute of Technology)',
        'Category:ROTC, Georgia Institute of Technology', 'Category:Georgia Tech Research Institute',
        'Category:Events at the Georgia Institute of Technology', 'Category:Georgia Institute of Technology (files only)',
    ],
    'commons search (namespace 6, first 100 hits each)': [
        '"Georgia School of Technology"', '"School of Technology" Atlanta', '"Georgia Institute of Technology" 1950',
        '"Georgia Institute of Technology" 1960', '"Georgia Institute of Technology" 1970', '"Georgia Tech" 1940s',
        '"Georgia Tech" campus 1980', '"Georgia Tech" postcard', 'Tichnor Georgia Tech', '"Knowles Dormitory"',
        '"Swann Dormitory"', '"Lyman Hall" chemistry Atlanta', '"A. French" textile Atlanta', '"Carnegie Library" "Georgia School"',
        '"Academic Building" Atlanta Tech', '"Administration Building" "Georgia Tech"', '"Grant Field" Atlanta',
        '"Heisman Gymnasium"', '"Naval Armory" Georgia Tech', '"Alexander Memorial Coliseum"', '"Neely" nuclear Georgia Tech',
        '"Georgia Tech" research reactor', '"Hightower" textile Georgia Tech', '"Brittain Dining Hall"', '"Price Gilbert"',
        '"Hinman" Georgia Tech', '"Rich Electronic Computer Center"', '"Couch School" Atlanta', '"O\'Keefe" school Atlanta',
        '"Academy of Medicine" Atlanta', '"Crum & Forster" Atlanta', '"Chi Phi" Atlanta Georgia Tech', '"Omega Chapter" Chi Phi',
        '"Georgia Tech" YMCA', '"Whitehead Memorial Hospital"', '"Electrical Building" Georgia', '"Georgia Tech" shop 1892',
        '"Georgia Tech" aerial', '"Georgia Tech" Olympic village 1996', '"Georgia Tech" dormitory 19', 'each residence hall by name',
        '"Guggenheim School of Aeronautics"', '"Mechanical Engineering Building" Georgia', '"Civil Engineering Building" Georgia Tech',
        '"Naval ROTC" Georgia Tech', '"Van Leer" Georgia Tech', '"Skiles" Georgia Tech', '"Architecture Building" Georgia Tech',
        '"President\'s House" Georgia Tech', '"Coon Building"', '"D. M. Smith" building', '"Savant Building"', '"Chapin Building"',
        '"power plant" "Georgia School of Technology"', 'and the other buildings by name (see tools/data/histphotos_report.md)',
    ],
    'commons title search (namespace 6, all hits)': [
        'intitle:"School of Technology"', 'intitle:"Georgia Tech" intitle:circa', 'intitle:"Georgia Institute of Technology" intitle:circa',
        'intitle:"Georgia Tech" intitle:19*', 'intitle:"Grant Field"', 'intitle:"Alexander Memorial Coliseum"', 'intitle:Coliseum Georgia Tech',
    ],
    'repository.gatech.edu (DSpace API /server/api/discover/search/objects)': [
        'Blue print yearbook 1912', 'Academic Building photograph', 'campus photograph 1900', 'Tech Tower photograph',
        'Carnegie Library Georgia Tech',
    ],
    'en.wikipedia.org (former names, and the files the articles use)': [
        'Main campus of the Georgia Institute of Technology', 'Georgia Institute of Technology Historic District',
        'History of the Georgia Institute of Technology', 'Tech Tower', 'Bobby Dodd Stadium', 'McCamish Pavilion',
        'Georgia Tech Library', 'Neely Nuclear Research Center', 'Academy of Medicine (Atlanta)', 'Crum & Forster Building',
        'Omega Chapter of the Chi Phi Fraternity', 'Georgia Tech Research Institute', 'Georgia Tech Campus Recreation Center',
    ],
    'second section (LOCAL), December 2026: page scans read and cut by hand (see the report, Batch 4)': [
        'archive.org advancedsearch: "blue print" georgia; identifier:blueprint*geor*; "Georgia School of Technology";'
        ' creator/subject Georgia Institute of Technology; "public buildings" PWA 1939; "america builds"',
        'iiif.archive.org content search and page images: the Bulletin July 1911-1921 (9 items), the catalogues 1901-04'
        ' and 1906-08, publicbuildingss00unitrich', 'repository.gatech.edu: Blue Print 1908-1930 (TEXT bitstreams'
        ' read for captions; Campus & Faculty PDFs 1911-1930 and the whole 1908, 1909, 1913, 1914, 1916 volumes)',
        'catalog.hathitrust.org API (rights of the Bulletin volumes: Full view); babel.hathitrust.org and the catalogue'
        ' search page answered with a Cloudflare challenge (HTTP 403) and were not used',
    ],
    'www.loc.gov/photos (?fo=json)': [
        'georgia school of technology', 'georgia tech', 'georgia institute of technology', 'technological school atlanta',
        'school of technology atlanta', 'tech atlanta ga', 'Grant Field atlanta', 'tech tower atlanta', 'carnegie library atlanta',
        'atlanta academy of medicine', 'crum forster atlanta', 'alexander memorial coliseum', 'chi phi atlanta',
        'atlanta school technology', 'georgia tech campus', 'georgia tech stadium', 'georgia school technology',
        'textile school atlanta', 'atlanta ga college', 'atlanta ga aerial', 'Detroit Publishing atlanta',
        'olympic village atlanta', 'atlanta aquatic center', 'heisman gymnasium', 'atlanta coliseum',
    ],
}

# ------------------------------------------------- the photographs chosen, by building (verified)
# each: file (Commons 'File:...') or loc (Library of Congress item id); caption (one sentence, after
# the source's own description); optional year + year_note (only when the source's date field is
# empty and its description dates it); optional credit (when the source's author/source fields
# need tidying, e.g. a bare URL).
MANUAL = {
    # Tech Tower: built as the Academic Building (1888), renamed the Administration Building (1959)
    'w42706709': [
        {'file': 'File:Tech Tower and Shop 1899.jpg', 'year': 1899, 'year_note': 'description: "circa 1899 ... published around 1899"',
         'caption': 'The Academic Building (Tech Tower, right) and the new Shop building (left), seen from Cherry Street near North Avenue, about 1899.',
         'credit': 'Unknown photographer (published by the Georgia School of Technology about 1899), Georgia Tech Library, Wikimedia Commons'},
        {'file': 'File:TheodoreRooseveltGeorgiaTech.jpg',
         'caption': 'President Theodore Roosevelt speaking in front of the Academic Building (Tech Tower) on 20 October 1905.',
         'credit': 'Unknown photographer, Wikimedia Commons'},
        {'file': 'File:Academic Building and Carnegie Library, Georgia School of Technology.jpg',
         'caption': 'The Academic Building (Tech Tower) with the Carnegie Library on the right, from the 1910 Blue Print yearbook.'},
        {'file': 'File:Academic Building, Georgia School of Technology.jpg',
         'caption': 'The Academic Building (Tech Tower), from the school\'s Bulletin of July 1913.'},
        {'file': 'File:Tech Tower, circa 1934.pdf',
         'caption': 'Tech Tower on the campus of the Georgia School of Technology, from the 1934 Blue Print yearbook (about 1934).'},
    ],
    # Carnegie Building: the Carnegie Library (1907), the library until 1953
    'w42706710': [
        {'file': 'File:Academic Building and Carnegie Library, Georgia School of Technology.jpg',
         'caption': 'The Carnegie Library (right) beside the Academic Building (Tech Tower), from the 1910 Blue Print yearbook.'},
        {'file': 'File:Carnegie Library and Lyman Hall, Georgia School of Technology.jpg',
         'caption': 'The Carnegie Library, with Lyman Hall in the background, from the 1910 Blue Print yearbook.'},
        {'file': 'File:Carnegie Library Building, Georgia School of Technology.jpg',
         'caption': 'The Carnegie Library Building, from the school\'s Bulletin of July 1913.'},
        {'file': 'File:Carnegie Library, Georgia School of Technology, 1916.jpg',
         'caption': 'The Carnegie Library, from the school\'s Bulletin of July 1916.'},
        {'file': 'File:Carnegie Library, Georgia School of Technology.jpg',
         'caption': 'The Carnegie Library, from the school\'s Bulletin of July 1921.'},
    ],
    # Lyman Hall: the Lyman Hall Laboratory of Chemistry (1906)
    'w42706703': [
        {'file': 'File:Lyman Hall, Georgia School of Technology.jpg',
         'caption': 'Lyman Hall, from the 1910 Blue Print yearbook.'},
        {'file': 'File:Lyman Hall Laboratory of Chemistry.jpg',
         'caption': 'The Lyman Hall Laboratory of Chemistry, from the school\'s Bulletin of July 1911.'},
        {'file': 'File:Lyman Hall Laboratory of Chemistry 1913.gif', 'year': 1913, 'year_note': 'description: "circa 1913"',
         'caption': 'The Lyman Hall Laboratory of Chemistry, about 1913.',
         'credit': 'Georgia Tech Library (Griffin photograph collection), Wikimedia Commons'},
        {'file': 'File:Lyman Hall and A. French Building, Georgia Tech.jpg',
         'caption': 'Lyman Hall, with the A. French Building in the background, from the school\'s Bulletin of July 1917.'},
        {'file': 'File:Lyman Hall, Georgia Tech.jpg',
         'caption': 'Lyman Hall, from the school\'s Bulletin of July 1921.'},
    ],
    # A. French Building: the A. French Textile School (1898)
    'w42706702': [
        {'file': 'File:A. French Building, Georgia School of Technology.jpg',
         'caption': 'The A. French Building, from the 1910 Blue Print yearbook.'},
        {'file': 'File:A. French Textile Building, Georgia School of Technology, 1911.jpg',
         'caption': 'The A. French Textile Building, from the school\'s Bulletin of July 1911.'},
        {'file': 'File:Lyman Hall and A. French Building, Georgia Tech.jpg',
         'caption': 'The A. French Building in the background behind Lyman Hall, from the school\'s Bulletin of July 1917.'},
        {'file': 'File:A. French Textile School.jpg',
         'caption': 'The A. French Textile Building, from the school\'s Bulletin of July 1921.'},
    ],
    # Savant Building: the Electrical (Engineering) Building (1901)
    'w42830543': [
        {'file': 'File:Georgia Tech 1900.jpg',
         'caption': 'A view of the Georgia School of Technology campus about 1900, with the Electrical Building, the Swann Dormitory and the Academic Building.',
         'credit': 'Georgia Tech Archives (Georgia Tech Library), Wikimedia Commons'},
        {'file': 'File:Electrical Building, Georgia Tech.jpg',
         'caption': 'The Electrical Building (now the Savant Building), from the 1910 Blue Print yearbook.'},
        {'file': 'File:Electrical Building, Georgia School of Technology, 1911.jpg',
         'caption': 'The Electrical Building (now the Savant Building), from the school\'s Bulletin of July 1911.'},
        {'file': 'File:Swann Dormitory and Electrical Building, Georgia School of Technology.jpg',
         'caption': 'The Swann Dormitory (left) and the Electrical Building (right), from the school\'s Bulletin of July 1913.'},
        {'file': 'File:Electrical Building, Georgia School of Technology.jpg',
         'caption': 'The Electrical Building (now the Savant Building), from the school\'s Bulletin of July 1921.'},
    ],
    # Swann Building: the Janie Austell Swann Dormitory (1901)
    'w42830610': [
        {'file': 'File:Georgia Tech 1900.jpg',
         'caption': 'A view of the Georgia School of Technology campus about 1900, with the Swann Dormitory, the Electrical Building and the Academic Building.',
         'credit': 'Georgia Tech Archives (Georgia Tech Library), Wikimedia Commons'},
        {'file': 'File:Campus of the Georgia School of Technology, 1908.jpg',
         'caption': 'The campus of the Georgia School of Technology in 1908 from the 1908 Blue Print yearbook, with the Swann Dormitory, the Electrical Building and the Academic Building.'},
        {'file': 'File:Swann Dormitory, Georgia Tech.jpg',
         'caption': 'The Swann Dormitory, from the 1910 Blue Print yearbook.'},
        {'file': 'File:Swann Dormitory, Georgia School of Technology.jpg',
         'caption': 'The Swann Dormitory, from the school\'s Bulletin of July 1913.'},
        {'file': 'File:Swann Dormitory and Electrical Building, Georgia School of Technology.jpg',
         'caption': 'The Swann Dormitory (left) and the Electrical Building (right), from the school\'s Bulletin of July 1913.'},
    ],
    # Chapin Building: the Joseph Brown Whitehead Memorial Hospital (1911), renamed in 1987
    'w42830641': [
        {'file': 'File:Joseph Brown Whitehead Memorial Hospital, Georgia School of Technology.jpg',
         'caption': 'The Joseph Brown Whitehead Memorial Hospital (now the Chapin Building), from the school\'s Bulletin of July 1913.'},
        {'file': 'File:Whitehead Memorial Hospital.jpg',
         'caption': 'The Whitehead Memorial Hospital (now the Chapin Building), from the school\'s Bulletin of July 1921.'},
    ],
    # Alumni and Faculty House: the Rockefeller YMCA Building (1911)
    'w42706716': [
        {'file': 'File:Rockefeller YMCA Building, Georgia School of Technology.jpg',
         'caption': 'The Rockefeller YMCA Building (now the Alumni and Faculty House), from the school\'s Bulletin of July 1911.'},
        {'file': 'File:Georgia Tech YMCA.jpg',
         'caption': 'The YMCA building (now the Alumni and Faculty House), from the school\'s Bulletin of July 1917.'},
        {'file': 'File:Lobby and Reading Room, Georgia Tech YMCA, 1917.jpg',
         'caption': 'The lobby and reading room inside the YMCA building, from the school\'s Bulletin of July 1917.'},
        {'file': 'File:Lunch Room, Georgia Tech YMCA, 1917.jpg',
         'caption': 'The lunch room inside the YMCA building, from the school\'s Bulletin of July 1917.'},
    ],
    # Coon Building (recorded here as 1920). Kept only the 1913 view of the shop wings, because a source
    # says they are the Coon Building's first units: Wikipedia, "Main campus of the Georgia Institute of
    # Technology" (Coon Building: "constructed in 1912 ... Originally called the New Shop Building") and
    # "Georgia Institute of Technology Historic District" ("John Saylor Coon Building (five units completed
    # between 1911-1938)"). The Bulletin's 1913 "Mechanical Engineering Building" is left out: nothing says
    # it is the present building (it may be the old Shop).
    'w42831047': [
        {'file': 'File:New Engineering Shop Buildings, Georgia School of Technology.jpg',
         'caption': 'The New Engineering Shop Buildings, the first units of what became the Coon Building (first called the New Shop Building), from the school\'s Bulletin of July 1913.'},
    ],
    # Knowles Dormitory (1897-1992)
    'lost-knowles': [
        {'file': 'File:Knowles Dormitory, Georgia School of Technology.jpg',
         'caption': 'The Knowles Dormitory, from the school\'s Bulletin of July 1913.'},
    ],
    # the Shop as rebuilt in 1892 (demolished 1968)
    'lost-shop2': [
        {'file': 'File:Tech Tower and Shop 1899.jpg', 'year': 1899, 'year_note': 'description: "circa 1899 ... published around 1899"',
         'caption': 'The new Shop building (left) beside the Academic Building (Tech Tower), seen from Cherry Street near North Avenue, about 1899.',
         'credit': 'Unknown photographer (published by the Georgia School of Technology about 1899), Georgia Tech Library, Wikimedia Commons'},
    ],
    # Brittain Dining Hall (1928)
    'w42706747': [
        {'file': 'File:Brittain Dining Hall, circa 1934.pdf',
         'caption': 'Brittain Dining Hall, from the 1934 Blue Print yearbook (about 1934).'},
        {'file': 'File:Grant Field, circa 1945.png',
         'caption': 'Grant Field looking east about 1945, with Brittain Dining Hall and several dormitories in the background (cover of the Georgia Tech Alumnus).'},
    ],
    # Harris Hall (1926)
    'w42706743': [
        {'file': 'File:Harris Hall, Georgia School of Technology.jpg',
         'caption': 'Harris Hall, from the Technique of 17 September 1926.'},
    ],
    # Hinman Research Building (the Engineering Research Building)
    'r4578450': [
        {'file': 'File:Georgia Tech Hinman Building.jpg', 'credit': 'Georgia Tech Research Institute (GTRI 75th anniversary media), Wikimedia Commons',
         'caption': 'The Hinman Research Building (the Engineering Research Building), home of the Georgia Tech Research Institute, about 1951 after its renovation.'},
    ],
    # Architecture East: the Architecture Building of 1952
    'w42829998': [
        {'file': 'File:Georgia Tech Architecture Building, 1952.png',
         'caption': 'The Architecture Building (now Architecture East), on the cover of the Georgia Tech Alumnus, autumn 1952.'},
    ],
    # Van Leer Building (1961)
    'w42706132': [
        {'file': 'File:Blake R. Van Leer Building, circa 1967.png',
         'caption': 'The Blake R. Van Leer Building, from the 1967 Blue Print yearbook (about 1967).'},
    ],
    # Skiles Building (1959)
    'r302115': [
        {'file': 'File:William Vernon Skiles Classroom Building, circa 1967.png',
         'caption': 'The William Vernon Skiles Classroom Building, from the 1967 Blue Print yearbook (about 1967).'},
    ],
    # O'Keefe Building: O'Keefe High School
    'w42726100': [
        {'file': "File:O'Keefe High School, Georgia Tech, circa 1967.png",
         'caption': "O'Keefe High School (now the O'Keefe Building), from the 1967 Blue Print yearbook (about 1967)."},
    ],
    # Student Center (1970)
    'r3178621': [
        {'file': 'File:Georgia Tech Student Center, circa 1972.png',
         'caption': 'The Student Center, from the 1972 Blue Print yearbook (about 1972).'},
    ],
    # Alexander Memorial Coliseum (1956-2011) and McCamish Pavilion, built inside its dome
    'lost-coliseum': [
        {'file': 'File:Alexander Coliseum interior 1980 GA1.jpg',
         'caption': 'The interior of Alexander Memorial Coliseum in 1980 (scanned Ektachrome slide).'},
    ],
    'w42726641': [
        {'file': 'File:Alexander Coliseum interior 1980 GA1.jpg',
         'caption': 'The interior of Alexander Memorial Coliseum, before it was rebuilt as McCamish Pavilion, in 1980 (scanned Ektachrome slide).'},
    ],
    # Neely Nuclear Research Center (1963-2000)
    'lost-neely': [
        # dated only "1960s"; its first year, 1960, would put it before the reactor was finished (1963)
        {'file': 'File:Neely Nuclear Reactor.jpg', 'credit': 'Georgia Tech Research Institute (GTRI 75th anniversary media), Wikimedia Commons',
         'year_fixed': None, 'year_note': 'date field "1960s"; the building was completed in 1963',
         'caption': 'The research reactor inside the Neely Nuclear Research Center, in the 1960s.'},
    ],
    # Campus Recreation Center: the Georgia Tech Aquatic Center of the 1996 Olympics
    'w179224195': [
        {'file': 'File:Georgia Tech Aquatic Center (1996).JPEG',
         'caption': 'Aerial view of the Georgia Tech Aquatic Center, an open-air venue of the 1996 Summer Olympics, on 31 July 1996.',
         'credit': 'MSGT Joseph Pittelli, U.S. Air Force (Defense Visual Information, VIRIN 960731-F-2723P-018), Wikimedia Commons'},
        {'file': 'File:JO Atlanta 1996 - Piscine.jpg', 'year': 1996, 'year_note': 'description: "Creation Date: (1996)"',
         'caption': 'The swimming venue of the 1996 Atlanta Olympics (the Georgia Tech Aquatic Center) with its crowd, 1996.',
         'credit': 'Dr. Edwin P. Ewing, Jr., CDC Public Health Image Library (PHIL 1490), Wikimedia Commons'},
    ],
}


# ------------------------------- second section: photographs cut from the scanned publications (Dec 2026)
# Not from Commons. Each was cut out of a page image of the school's own publications (the Blue Print
# yearbooks 1908-1927 as PDFs on repository.gatech.edu (SMARTech); the Bulletin and catalogue scans of the
# University of Illinois copies on the Internet Archive; the PWA survey "Public Buildings", 1939, Internet
# Archive), checked by eye, and saved as gatech/img/hist/<file>.jpg (no wider than 1280 px, JPEG q82) with a
# 500 px thumbnail <file>_s.jpg. The image files are the record: this script does not fetch them again; it
# copies these rows into the JSON as they are. 'page' is the Internet Archive page (details/<id>/page/n<k>)
# or the SMARTech item handle; 'note' gives the PDF section and page, the printed caption and, for a
# former name, the source that documents it. Rules as above (caption names the building or a documented
# former name; publication year; public domain: published before 1929, or a U.S. government work).
# How they were found and what was left out: tools/data/histphotos_report.md, "Batch 4".
LOCAL = {
    'w42830677': [
        {'file': 'smartech-bp1925-campus_p9_1', 'year': 1925, 'page': 'https://repository.gatech.edu/handle/1853/14464',
         'credit': 'The Blue Print 1925, Georgia School of Technology (Georgia Tech Library, SMARTech)',
         'licence': 'Public domain (published 1925)',
         'caption': 'The Physics Building (now the D. M. Smith Building), from the 1925 Blue Print yearbook.',
         'note': "Campus & Faculty PDF p.9; caption 'The Physics Building'; D. M. Smith = Carnegie Physics Building (HSR 2000, SMARTech 1853/67532; CHPP 2009 'D.M. Smith (Old Physics) Building', which cites this photograph)"},
    ],
    'w42706702': [
        {'file': 'smartech-bp1925-campus_p10_1', 'year': 1925, 'page': 'https://repository.gatech.edu/handle/1853/14464',
         'credit': 'The Blue Print 1925, Georgia School of Technology (Georgia Tech Library, SMARTech)',
         'licence': 'Public domain (published 1925)',
         'caption': 'The Textile Building (the A. French Building), from the 1925 Blue Print yearbook.',
         'note': "Campus & Faculty PDF p.10 left; caption 'The Textile Building'"},
        {"file": "smartech-archive-015349", "year": 1900, "page": "https://repository.gatech.edu/handle/1853/015349", "credit": "Georgia Tech Archives (Georgia Tech Library, SMARTech, uac375_VA-0243a)", "licence": "Public domain (an unpublished photograph by an unknown photographer, made about 1900: more than 120 years ago)", "caption": "The French Textile Engineering Building (the A. French Building), its name over the door, about 1900.", "note": "SMARTech 1853/015349 'French Textile Engineering Building', circa 1900. No photographer recorded; 120-year rule for unpublished works of unknown authorship."},
    ],
    'w42830641': [
        {'file': 'smartech-bp1925-campus_p10_2', 'year': 1925, 'page': 'https://repository.gatech.edu/handle/1853/14464',
         'credit': 'The Blue Print 1925, Georgia School of Technology (Georgia Tech Library, SMARTech)',
         'licence': 'Public domain (published 1925)',
         'caption': 'The entrance of the Whitehead Memorial Hospital (now the Chapin Building), from the 1925 Blue Print yearbook.',
         'note': "Campus & Faculty PDF p.10 right; caption 'Whitehead Memorial Hospital'"},
        {'file': 'smartech-bp1927-campus_p10_1', 'year': 1927, 'page': 'https://repository.gatech.edu/handle/1853/15062',
         'credit': 'The Blue Print 1927, Georgia School of Technology (Georgia Tech Library, SMARTech)',
         'licence': 'Public domain (published 1927)',
         'caption': 'The school hospital (the Whitehead Memorial Hospital, now the Chapin Building), from the 1927 Blue Print yearbook.',
         'note': "Campus & Faculty PDF p.10 left; caption 'The Hospital' (the Joseph Brown Whitehead Memorial Hospital, the campus infirmary; same portico as the 1925 view)"},
    ],
    'lost-shop2': [
        {'file': 'generalcatalo0104geor_p9_1', 'year': 1902, 'page': 'https://archive.org/details/generalcatalo0104geor/page/n9',
         'credit': 'Annual Announcement 1901-1902, Georgia School of Technology (University of Illinois copy, Internet Archive)',
         'licence': 'Public domain (published 1902)',
         'caption': "The Shops (the Shop building of 1892, with its arched entrance) between the Electrical Building and the Academic Building, detail of the campus panorama in the school's catalogue of April 1902.",
         'note': "fold-out plate 'Campus and Buildings, Georgia School of Technology'; captions under the photograph: Swann Dormitory, Electrical Building, Shops, Academic Building, The A. French Textile School, Dormitories, Knowles Dormitory; the same plate is in the 1902-03 and 1903-04 catalogues in this volume. Detail around the Shops."},
        {'file': 'smartech-bp1925-campus_p12_1', 'year': 1925, 'page': 'https://repository.gatech.edu/handle/1853/14464',
         'credit': 'The Blue Print 1925, Georgia School of Technology (Georgia Tech Library, SMARTech)',
         'licence': 'Public domain (published 1925)',
         'caption': 'The entrance of the Old Shop Building, from the 1925 Blue Print yearbook.',
         'note': "Campus & Faculty PDF p.12 left; caption 'Old Shop Building'"},
        {"file": "ahc-athpc-1664", "year": 1895, "page": "https://dlg.usg.edu/record/geh_athpc_1664", "credit": "Atlanta History Photograph Collection, Kenan Research Center, Atlanta History Center (via the Digital Library of Georgia)", "licence": "Public domain (No Copyright – United States, as the Atlanta History Center marks it)", "caption": "The Shop of 1892 (left) and the Academic Building (Tech Tower), behind a picket fence, about 1895.", "note": "Digital Library of Georgia geh_athpc_1664, dated 1895; rights statement NoC-US (rightsstatements.org). Image from album.atlantahistorycenter.com (600 px; some carry the Center's watermark). Description: 'View of (l-r) an unidentified building and the ... Academic Building'. In 1895 the only building beside the Academic Building was the Shop rebuilt after the 1892 fire (Knowles Dormitory came in 1897): identified on that ground, not by the source. Found 2 December 2026 (owner: 'search literally everywhere', 'all photos possible')."},
    ],
    'w42706740': [
        {'file': 'smartech-bp1927-campus_p7_2', 'year': 1927, 'page': 'https://repository.gatech.edu/handle/1853/15062',
         'credit': 'The Blue Print 1927, Georgia School of Technology (Georgia Tech Library, SMARTech)',
         'licence': 'Public domain (published 1927)',
         'caption': 'The Julius Brown Dormitory (Brown Hall), with the Grant Field stands and Tech Tower behind, from the 1927 Blue Print yearbook.',
         'note': "Campus & Faculty PDF p.7 right; caption 'Julius Brown Dormitory'"},
    ],
    'w42706679': [
        {'file': 'smartech-bp1927-campus_p9_1', 'year': 1927, 'page': 'https://repository.gatech.edu/handle/1853/15062',
         'credit': 'The Blue Print 1927, Georgia School of Technology (Georgia Tech Library, SMARTech)',
         'licence': 'Public domain (published 1927)',
         'caption': 'The Ceramics Building (the Ceramic Engineering Building, now the Hall Building), from the 1927 Blue Print yearbook.',
         'note': "Campus & Faculty PDF p.9 left; caption 'Ceramics Building'; Hall Building = Old Ceramic Engineering Building (HSR title, SMARTech 1853/024656; CHPP 2009 'Ceramic Engineering Building/Navy ROTC Armory (No. 59) in 1924')"},
    ],
    'w42706690': [
        {'file': 'bulletinofgeorgi1916geor_p20_1', 'year': 1916, 'page': 'https://archive.org/details/bulletinofgeorgi1916geor/page/n20',
         'credit': 'Bulletin of the Georgia School of Technology, July 1916 (University of Illinois copy, Internet Archive)',
         'licence': 'Public domain (published 1916)',
         'caption': "The new Power Station and Engineering Laboratory (the campus power plant, now the Holland Building), from the school's Bulletin of July 1916.",
         'note': "page printed sideways; caption 'The New Power Station and Engineering Laboratory. This building will contain a complete equipment of the most modern machinery.' Same photograph in the July 1917 Bulletin (on Commons, rejected in batch 1 for want of a documented name) and the 1917 Blue Print. The power plant of 1914 = Archibald D. Holland Plant (CHPP 2009). HathiTrust: Full view (uiuo.ark:/13960/t69324x2r)."},
        {'file': 'smartech-bp1920-campus_p13_1', 'year': 1920, 'page': 'https://repository.gatech.edu/handle/1853/14414',
         'credit': 'The Blue Print 1920, Georgia School of Technology (Georgia Tech Library, SMARTech)',
         'licence': 'Public domain (published 1920)',
         'caption': 'The Power Plant (now the Holland Building) with its chimney, the A. French textile building behind, from the 1920 Blue Print yearbook.',
         'note': "Campus & Faculty PDF p.13; caption 'Power Plant'; page text: 'In the back ground can be seen a view of the Textile Engineering Building'. Same photograph printed smaller in the 1919 Blue Print (Campus PDF p.9)"},
    ],
    'w42831047': [
        {'file': 'smartech-bp1920-campus_p11_1', 'year': 1920, 'page': 'https://repository.gatech.edu/handle/1853/14414',
         'credit': 'The Blue Print 1920, Georgia School of Technology (Georgia Tech Library, SMARTech)',
         'licence': 'Public domain (published 1920)',
         'caption': 'The Mechanical Building (the Mechanical Engineering Building, now the Coon Building), from the 1920 Blue Print yearbook.',
         'note': "Campus & Faculty PDF p.11; caption 'Mechanical Building'; page text: 'the building now known as the Mechanical Engineering Building was begun in February, 1911 ... will consist of five units, three of which are now completed'; CHPP 2009: 'Mechanical Engineering Building (now John Saylor Coon Building) in 1920'. Same photograph in the 1919 Blue Print (Campus PDF p.10)"},
    ],
    'w42706716': [
        {'file': 'smartech-bp1918-campus_p15_1', 'year': 1918, 'page': 'https://repository.gatech.edu/handle/1853/14412',
         'credit': 'The Blue Print 1918, Georgia School of Technology (Georgia Tech Library, SMARTech)',
         'licence': 'Public domain (published 1918)',
         'caption': "The John D. Rockefeller Young Men's Christian Association Building (now the Alumni and Faculty House), from the 1918 Blue Print yearbook.",
         'note': "Campus & Faculty PDF p.15; caption 'The John D. Rockefeller Young Men's Christian Association Building'. (The 1916 and 1917 Blue Prints print another, older view captioned in the plate 'The Rockefeller Y.M.C.A. Building', probably the one already used from the 1911 Bulletin; not added.)"},
    ],
    'lost-knowles': [
        {'file': 'smartech-bp1908_p12_1', 'year': 1908, 'page': 'https://repository.gatech.edu/handle/1853/12285',
         'credit': 'The Blue Print 1908, Georgia School of Technology (Georgia Tech Library, SMARTech)',
         'licence': 'Public domain (published 1908)',
         'caption': 'Knowles Dormitory, detail of the campus panorama in the 1908 Blue Print yearbook.',
         'note': "whole-volume PDF p.12, fold-out 'Campus and Buildings'; captions: Swann Dormitory, Electrical Building, Shops, Academic Building, ..., Knowles Dormitory (far right). Detail of the right end. The whole panorama is on Commons (Campus of the Georgia School of Technology, 1908.jpg, used for the Swann Building)."},
        {"file": "smartech-technique1968-02-02_p6_1", "year": 1968, "page": "https://repository.gatech.edu/handle/1853/78389", "credit": "Childress, The Technique, 2 February 1968 (Georgia Tech Library, SMARTech)", "licence": "Public domain (published 1968 without a copyright notice)", "caption": "The Knowles Building, with workmen on a ladder and fire escape, February 1968.", "note": "The Technique, 2 February 1968, p.6, 'Tech Today, Tech Tomorrow' (photos by Childress); caption 'KNOWLES BUILDING'. No copyright notice in the issue's text. Found 2 December 2026."},
    ],
    'lost-heisman': [
        {'file': 'publicbuildingss00unitrich_p353_1', 'year': 1939, 'page': 'https://archive.org/details/publicbuildingss00unitrich/page/n353',
         'credit': 'Public Buildings: A Survey of Architecture of Projects Constructed by Federal and Other Governmental Bodies, 1933-1939, U.S. Public Works Administration, 1939 (Prelinger Library copy, Internet Archive)',
         'licence': 'Public domain (U.S. government publication, 1939)',
         'caption': 'The Auditorium and Gymnasium of the Georgia School of Technology (the Heisman Gymnasium), a Public Works Administration project completed in January 1937, from the PWA survey Public Buildings (1939).',
         'note': "book p.320, PWA project Ga. 1112; caption 'Auditorium and Gymnasium, Georgia School of Technology, Atlanta, Georgia'; text: the school 'until the completion of this project had never had a gymnasium or an auditorium ... completed in January 1937'. Identified as the Heisman Gymnasium (history.js: New Deal gymnasium begun 1935, recorded 1937) and by comparison with the Georgia Tech Archives photograph 'Heisman Gymnasium' (SMARTech 1853/015657, viewed only, not used): same Art Deco front, GST panels and chimney. IA possible-copyright-status NOT_IN_COPYRIGHT."},
        {'file': 'publicbuildingss00unitrich_p353_2', 'year': 1939, 'page': 'https://archive.org/details/publicbuildingss00unitrich/page/n353',
         'credit': 'Public Buildings: A Survey of Architecture of Projects Constructed by Federal and Other Governmental Bodies, 1933-1939, U.S. Public Works Administration, 1939 (Prelinger Library copy, Internet Archive)',
         'licence': 'Public domain (U.S. government publication, 1939)',
         'caption': 'The Gymnasium entrance with its GST panels (the Heisman Gymnasium), from the PWA survey Public Buildings (1939).',
         'note': "book p.320, PWA project Ga. 1112; caption 'Auditorium and Gymnasium, Georgia School of Technology, Atlanta, Georgia'; text: the school 'until the completion of this project had never had a gymnasium or an auditorium ... completed in January 1937'. Identified as the Heisman Gymnasium (history.js: New Deal gymnasium begun 1935, recorded 1937) and by comparison with the Georgia Tech Archives photograph 'Heisman Gymnasium' (SMARTech 1853/015657, viewed only, not used): same Art Deco front, GST panels and chimney. IA possible-copyright-status NOT_IN_COPYRIGHT. (second photograph on the page)"},
        {"file": "smartech-bp1954-colleges_p15_2", "year": 1954, "page": "https://repository.gatech.edu/handle/1853/27092", "credit": "The Blue Print 1954, Georgia Institute of Technology (Georgia Tech Library, SMARTech)", "licence": "Public domain (published 1954 without a copyright notice)", "caption": "The Gymnasium (the Heisman Gymnasium), with a sign to the north stand of Grant Field, from the 1954 Blue Print yearbook.", "note": "'1 1954 Colleges and Faculty.pdf' p.15; caption 'Gymnasium'. No copyright notice in the volume's text on SMARTech (the 1940, 1941-43, 1947-48 and 1963 volumes have one). Used at the owner's decision, 1 December 2026, to take the Blue Prints after 1930. Identified as the Heisman Gymnasium: the same Art Deco front and GST panels as the PWA photographs already used, and the sign \"North Stand Gate 24\"."},
    ],
    # Blue Print yearbooks 1939-1955 (1 December 2026, third batch: volumes after 1930 without a copyright notice)
    'w42831083': [
        {"file": "smartech-bp1939-college_p16_1", "year": 1939, "page": "https://repository.gatech.edu/handle/1853/16367", "credit": "The Blue Print 1939, Georgia School of Technology (Georgia Tech Library, SMARTech)", "licence": "Public domain (published 1939 without a copyright notice)", "caption": "The Daniel Guggenheim School of Aeronautics (the Guggenheim Building), from the 1939 Blue Print yearbook.", "note": "'1939 College.pdf' p.16; caption 'Guggenheim School of Aeronautics'. No copyright notice in the volume's text on SMARTech (the 1940, 1941-43, 1947-48 and 1963 volumes have one). Used at the owner's decision, 1 December 2026, to take the Blue Prints after 1930. (A page-coloured patch covers the corner of the photograph above it on the page.)"},
        {"file": "smartech-bp1950-college_p20_1", "year": 1950, "page": "https://repository.gatech.edu/handle/1853/25447", "credit": "The Blue Print 1950, Georgia Institute of Technology (Georgia Tech Library, SMARTech)", "licence": "Public domain (published 1950 without a copyright notice)", "caption": "The Daniel Guggenheim School of Aeronautical Engineering (the Guggenheim Building), from the 1950 Blue Print yearbook.", "note": "'1950 1 College.pdf' p.20; caption 'The Daniel Guggenheim School of Aeronautical Engineering'. No copyright notice in the volume's text on SMARTech (the 1940, 1941-43, 1947-48 and 1963 volumes have one). Used at the owner's decision, 1 December 2026, to take the Blue Prints after 1930."},
    ],
    'w42706752': [
        {"file": "smartech-bp1939-college_p17_1", "year": 1939, "page": "https://repository.gatech.edu/handle/1853/16367", "credit": "The Blue Print 1939, Georgia School of Technology (Georgia Tech Library, SMARTech)", "licence": "Public domain (published 1939 without a copyright notice)", "caption": "Cloudman Hall, from the 1939 Blue Print yearbook.", "note": "'1939 College.pdf' p.17; caption 'Cloudman Hall'. No copyright notice in the volume's text on SMARTech (the 1940, 1941-43, 1947-48 and 1963 volumes have one). Used at the owner's decision, 1 December 2026, to take the Blue Prints after 1930."},
    ],
    'w42796721': [
        {"file": "smartech-bp1953-colleges_p19_1", "year": 1953, "page": "https://repository.gatech.edu/handle/1853/26715", "credit": "The Blue Print 1953, Georgia Institute of Technology (Georgia Tech Library, SMARTech)", "licence": "Public domain (published 1953 without a copyright notice)", "caption": "The President's Home, from the 1953 Blue Print yearbook.", "note": "'1 1953 Colleges and Grads.pdf' p.19; caption 'LEFT: The President's Home'. No copyright notice in the volume's text on SMARTech (the 1940, 1941-43, 1947-48 and 1963 volumes have one). Used at the owner's decision, 1 December 2026, to take the Blue Prints after 1930."},
        {"file": "smartech-bp1954-colleges_p14_2", "year": 1954, "page": "https://repository.gatech.edu/handle/1853/27092", "credit": "The Blue Print 1954, Georgia Institute of Technology (Georgia Tech Library, SMARTech)", "licence": "Public domain (published 1954 without a copyright notice)", "caption": "The President's Home, from the 1954 Blue Print yearbook.", "note": "'1 1954 Colleges and Faculty.pdf' p.14; caption 'President's Home'. No copyright notice in the volume's text on SMARTech (the 1940, 1941-43, 1947-48 and 1963 volumes have one). Used at the owner's decision, 1 December 2026, to take the Blue Prints after 1930."},
    ],
    'lost-hightower': [
        {"file": "smartech-bp1953-colleges_p26_1", "year": 1953, "page": "https://repository.gatech.edu/handle/1853/26715", "credit": "The Blue Print 1953, Georgia Institute of Technology (Georgia Tech Library, SMARTech)", "licence": "Public domain (published 1953 without a copyright notice)", "caption": "The Hightower Building of the School of Textile Engineering, from the 1953 Blue Print yearbook.", "note": "'1 1953 Colleges and Grads.pdf' p.26; caption 'Hightower Building, School of Textile Engineering'. No copyright notice in the volume's text on SMARTech (the 1940, 1941-43, 1947-48 and 1963 volumes have one). Used at the owner's decision, 1 December 2026, to take the Blue Prints after 1930."},
        {"file": "smartech-bp1955-school_p27_1", "year": 1955, "page": "https://repository.gatech.edu/handle/1853/27463", "credit": "The Blue Print 1955, Georgia Institute of Technology (Georgia Tech Library, SMARTech)", "licence": "Public domain (published 1955 without a copyright notice)", "caption": "The Hightower Textile Building, from the 1955 Blue Print yearbook.", "note": "'1 1955 School and Depts.pdf' p.27; caption '... the Hightower Textile Building ...'. No copyright notice in the volume's text on SMARTech (the 1940, 1941-43, 1947-48 and 1963 volumes have one). Used at the owner's decision, 1 December 2026, to take the Blue Prints after 1930. (The 1954 Blue Print prints the same photograph as \"Textile Engineering Building\"; not added.)"},
    ],
    'w42706678': [
        {"file": "smartech-bp1953-colleges_p27_1", "year": 1953, "page": "https://repository.gatech.edu/handle/1853/26715", "credit": "The Blue Print 1953, Georgia Institute of Technology (Georgia Tech Library, SMARTech)", "licence": "Public domain (published 1953 without a copyright notice)", "caption": "The Civil Engineering Building (now the Old Civil Engineering Building), from the 1953 Blue Print yearbook.", "note": "'1 1953 Colleges and Grads.pdf' p.27; caption 'The Civil Engineering Building'. No copyright notice in the volume's text on SMARTech (the 1940, 1941-43, 1947-48 and 1963 volumes have one). Used at the owner's decision, 1 December 2026, to take the Blue Prints after 1930. The 1952 volume: \"The Civil Engineering Building, completed in 1938\"."},
    ],
    'w42706741': [
        {"file": "smartech-bp1954-colleges_p13_1", "year": 1954, "page": "https://repository.gatech.edu/handle/1853/27092", "credit": "The Blue Print 1954, Georgia Institute of Technology (Georgia Tech Library, SMARTech)", "licence": "Public domain (published 1954 without a copyright notice)", "caption": "Smith Dormitory (Smith Hall), from the 1954 Blue Print yearbook.", "note": "'1 1954 Colleges and Faculty.pdf' p.13; caption 'Smith Dormitory'. No copyright notice in the volume's text on SMARTech (the 1940, 1941-43, 1947-48 and 1963 volumes have one). Used at the owner's decision, 1 December 2026, to take the Blue Prints after 1930."},
    ],
    'w42706705': [
        {"file": "smartech-bp1954-colleges_p14_1", "year": 1954, "page": "https://repository.gatech.edu/handle/1853/27092", "credit": "The Blue Print 1954, Georgia Institute of Technology (Georgia Tech Library, SMARTech)", "licence": "Public domain (published 1954 without a copyright notice)", "caption": "The Bradley Building, from the 1954 Blue Print yearbook.", "note": "'1 1954 Colleges and Faculty.pdf' p.14; caption 'Bradley Building'. No copyright notice in the volume's text on SMARTech (the 1940, 1941-43, 1947-48 and 1963 volumes have one). Used at the owner's decision, 1 December 2026, to take the Blue Prints after 1930."},
        {"file": "smartech-bp1955-school_p22_1", "year": 1955, "page": "https://repository.gatech.edu/handle/1853/27463", "credit": "The Blue Print 1955, Georgia Institute of Technology (Georgia Tech Library, SMARTech)", "licence": "Public domain (published 1955 without a copyright notice)", "caption": "The Bradley Building, from the 1955 Blue Print yearbook.", "note": "'1 1955 School and Depts.pdf' p.22; caption '... or sipped coffee in the Bradley Building ...'. No copyright notice in the volume's text on SMARTech (the 1940, 1941-43, 1947-48 and 1963 volumes have one). Used at the owner's decision, 1 December 2026, to take the Blue Prints after 1930."},
    ],
    'w42706760': [
        {"file": "smartech-bp1954-colleges_p15_1", "year": 1954, "page": "https://repository.gatech.edu/handle/1853/27092", "credit": "The Blue Print 1954, Georgia Institute of Technology (Georgia Tech Library, SMARTech)", "licence": "Public domain (published 1954 without a copyright notice)", "caption": "Glenn Dormitory (Glenn Hall), from the 1954 Blue Print yearbook.", "note": "'1 1954 Colleges and Faculty.pdf' p.15; caption 'Glenn Dormitory'. No copyright notice in the volume's text on SMARTech (the 1940, 1941-43, 1947-48 and 1963 volumes have one). Used at the owner's decision, 1 December 2026, to take the Blue Prints after 1930."},
    ],
    'lost-armory': [
        {"file": "smartech-bp1954-colleges_p17_1", "year": 1954, "page": "https://repository.gatech.edu/handle/1853/27092", "credit": "The Blue Print 1954, Georgia Institute of Technology (Georgia Tech Library, SMARTech)", "licence": "Public domain (published 1954 without a copyright notice)", "caption": "The Naval Armory, from the 1954 Blue Print yearbook.", "note": "'1 1954 Colleges and Faculty.pdf' p.17; caption 'Naval Armory'. No copyright notice in the volume's text on SMARTech (the 1940, 1941-43, 1947-48 and 1963 volumes have one). Used at the owner's decision, 1 December 2026, to take the Blue Prints after 1930."},
    ],
    'r3178630': [
        {"file": "smartech-bp1955-school_p26_1", "year": 1955, "page": "https://repository.gatech.edu/handle/1853/27463", "credit": "The Blue Print 1955, Georgia Institute of Technology (Georgia Tech Library, SMARTech)", "licence": "Public domain (published 1955 without a copyright notice)", "caption": "The Price Gilbert Library, from the 1955 Blue Print yearbook.", "note": "'1 1955 School and Depts.pdf' p.26; caption '... or the study center of Tech, the Price Gilbert Library ...'. No copyright notice in the volume's text on SMARTech (the 1940, 1941-43, 1947-48 and 1963 volumes have one). Used at the owner's decision, 1 December 2026, to take the Blue Prints after 1930. (The 1954 volume has another view, printed at a slant; not used.)"},
    ],
    'w42706762': [
        {"file": "smartech-bp1955-school_p26_2", "year": 1955, "page": "https://repository.gatech.edu/handle/1853/27463", "credit": "The Blue Print 1955, Georgia Institute of Technology (Georgia Tech Library, SMARTech)", "licence": "Public domain (published 1955 without a copyright notice)", "caption": "Towers Dormitory (Towers Hall), seen from the Quadrangle, from the 1955 Blue Print yearbook.", "note": "'1 1955 School and Depts.pdf' p.26; caption '... or Towers Dormitory, here seen from the Quadrangle ...'. No copyright notice in the volume's text on SMARTech (the 1940, 1941-43, 1947-48 and 1963 volumes have one). Used at the owner's decision, 1 December 2026, to take the Blue Prints after 1930."},
    ],
    'lost-coliseum': [
        {"file": "smartech-bp1958-college_p27_1", "year": 1958, "page": "https://repository.gatech.edu/handle/1853/30579", "credit": "The Blue Print 1958, Georgia Institute of Technology (Georgia Tech Library, SMARTech)", "licence": "Public domain (published 1958 without a copyright notice)", "caption": "Alexander Memorial Coliseum, two years after it opened, from the 1958 Blue Print yearbook.", "note": "'1 1958 College Features.pdf' p.27; caption 'THE DOME SHAPE OF THE ALEXANDER MEMORIAL COLISEUM MAKES IT THE MOST UNUSUAL AND EYE-CATCHING BUILDING ON CAMPUS.' No copyright notice in the volume's text on SMARTech or on its title pages (the 1940, 1941-43, 1947-48 and 1963 volumes have one). Used at the owner's decision, 1 December 2026, to take the Blue Prints after 1930 (and again, 1 December 2026: \"go ahead with archive photos\")."},
        {"file": "smartech-bp1964-college_p10_1", "year": 1964, "page": "https://repository.gatech.edu/handle/1853/32429", "credit": "The Blue Print 1964, Georgia Institute of Technology (Georgia Tech Library, SMARTech)", "licence": "Public domain (published 1964 without a copyright notice)", "caption": "Alexander Memorial Coliseum at twilight, from the 1964 Blue Print yearbook.", "note": "'1 1964 College, Faculty and Administration.pdf' p.10; caption 'Bathed in the pastels of twilight, the Coliseum is strangely serene in the absence of athletic activity within.' No copyright notice in the volume's text on SMARTech or on its title pages (the 1940, 1941-43, 1947-48 and 1963 volumes have one). Used at the owner's decision, 1 December 2026, to take the Blue Prints after 1930 (and again, 1 December 2026: \"go ahead with archive photos\")."},
    ],
    'w42706132': [
        {"file": "smartech-bp1966-intro_p6_1", "year": 1966, "page": "https://repository.gatech.edu/handle/1853/33001", "credit": "The Blue Print 1966, Georgia Institute of Technology (Georgia Tech Library, SMARTech)", "licence": "Public domain (published 1966 without a copyright notice)", "caption": "The Electrical Engineering Building (now the Van Leer Building) at night, from the 1966 Blue Print yearbook.", "note": "'1 1965 Intro & Departments.pdf' p.6 (the section of the 1966 volume, 'BLUEPRINT 66', is filed under 1965); caption 'The Electrical Engineering Building houses up-to-date equipment for the department's well-trained students.' No copyright notice in the volume's text on SMARTech or on its title pages (the 1940, 1941-43, 1947-48 and 1963 volumes have one). Used at the owner's decision, 1 December 2026, to take the Blue Prints after 1930 (and again, 1 December 2026: \"go ahead with archive photos\")."},
        {"file": "smartech-bp1969-admin_p33_1", "year": 1969, "page": "https://repository.gatech.edu/handle/1853/35276", "credit": "The Blue Print 1969, Georgia Institute of Technology (Georgia Tech Library, SMARTech)", "licence": "Public domain (published 1969 without a copyright notice)", "caption": "The Blake Ragsdale Van Leer Electrical Engineering Building, from the 1969 Blue Print yearbook.", "note": "'03 1969 Administration and Departments.pdf' p.33; caption 'ABOVE: The Blake Ragsdale Van Leer Electrical Engineering Building.' (its name is also on the wall). Cut short of the right edge, where the head of a man in the photograph below overlaps it. No copyright notice in the volume's text on SMARTech or on its title pages (the 1940, 1941-43, 1947-48 and 1963 volumes have one). Used at the owner's decision, 1 December 2026, to take the Blue Prints after 1930 (and again, 1 December 2026: \"go ahead with archive photos\")."},
    ],
    'r3178624': [
        {"file": "smartech-bp1968-academics_p52_1", "year": 1968, "page": "https://repository.gatech.edu/handle/1853/34899", "credit": "The Blue Print 1968, Georgia Institute of Technology (Georgia Tech Library, SMARTech)", "licence": "Public domain (published 1968 without a copyright notice)", "caption": "The new Physics Building (now the Howey Physics Building), just completed, from the 1968 Blue Print yearbook.", "note": "'3 1968 Academics.pdf' p.52, under the heading 'New Physics Building: A Step Toward the Future'; caption 'ABOVE LEFT: The completion of the new building brought about many new changes within the department.' The 1967 volume (p.51) says the department expected to move in that summer; Howey is the physics building of 1967 (Fact Book). No copyright notice in the volume's text on SMARTech or on its title pages (the 1940, 1941-43, 1947-48 and 1963 volumes have one). Used at the owner's decision, 1 December 2026, to take the Blue Prints after 1930 (and again, 1 December 2026: \"go ahead with archive photos\")."},
    ],
    'w88636657': [
        {"file": "smartech-bp1971-academics_p60_1", "year": 1971, "page": "https://repository.gatech.edu/handle/1853/36253", "credit": "The Blue Print 1971, Georgia Institute of Technology (Georgia Tech Library, SMARTech)", "licence": "Public domain (published 1971 without a copyright notice)", "caption": "The Boggs Building (the chemistry building), just opened, from the 1971 Blue Print yearbook.", "note": "'4 1971 Academics.pdf' p.60 (printed page 237); caption 'Bogg's Laboratory of Chemistry opened in the fall of 1970.' The same section (p.58): 'the completion of the new $5 million Boggs Building'. No copyright notice in the volume's text on SMARTech or on its title and contents pages (the 1973, 1975, 1976 and 1977 volumes print one). Used at the owner's decision, 1 December 2026, to take the Blue Prints after 1930 (and again, 1 December 2026: \"go ahead with archive photos\")."},
    ],
    'w179212361': [
        {"file": "smartech-alumnus1944-01_p1_1", "year": 1944, "page": "https://repository.gatech.edu/handle/1853/51068", "credit": "The Georgia Tech Alumnus, January-February 1944 (vol. XXII, no. 3), Georgia Tech Alumni Association (Georgia Tech Library, SMARTech)", "licence": "Public domain (published 1944 without a copyright notice)", "caption": "The new chemistry laboratory (the Daniel Laboratory) at Fowler and Third Streets, on the cover of the Georgia Tech Alumnus, January-February 1944.", "note": "Cover, lower photograph; caption 'New Chemical Laboratory Building Corner Fowler and Third'. Third Street is now Bobby Dodd Way; the Daniel Laboratory (1942) is the building at that corner, and the May-June 1942 issue reports an 'Additional Chemistry Building About Ready'. No copyright notice in the issue's text on SMARTech (OCR, searched in full); its masthead gives only the second-class mailing entry (some other issues do print one: October 1958, the 1961 and 1964 supplements). Used at the owner's decision, 1 December 2026, to take the archive's publications after 1930 (\"go ahead with archive photos\"); found 2 December 2026 (\"find more photos\")."},
    ],
    'r4578449': [
        {"file": "smartech-alumnus1955-07_p9_1", "year": 1955, "page": "https://repository.gatech.edu/handle/1853/51088", "credit": "The Georgia Tech Alumnus, July 1955 (vol. 33, no. 6), Georgia Tech Alumni Association (Georgia Tech Library, SMARTech)", "licence": "Public domain (published 1955 without a copyright notice)", "caption": "The Rich Electronic Computer Center nearing completion, its name on the wall, from the Georgia Tech Alumnus, July 1955.", "note": "p.9; caption 'The Rich Electronic Computer Center nears completion and is expected to be in operation sometime this fall. ... The Architect is A. T. Bradbury.' No copyright notice in the issue's text on SMARTech (OCR, searched in full); its masthead gives only the second-class mailing entry (some other issues do print one: October 1958, the 1961 and 1964 supplements). Used at the owner's decision, 1 December 2026, to take the archive's publications after 1930 (\"go ahead with archive photos\"); found 2 December 2026 (\"find more photos\")."},
        {"file": "smartech-alumnus1956-09_p20_1", "year": 1956, "page": "https://repository.gatech.edu/handle/1853/51089", "credit": "The Georgia Tech Alumnus, September 1956 (vol. 35, no. 1), Georgia Tech Alumni Association (Georgia Tech Library, SMARTech)", "licence": "Public domain (published 1956 without a copyright notice)", "caption": "The entrance of the Rich Electronic Computer Center, from the Georgia Tech Alumnus, September 1956.", "note": "p.20; caption 'The Tech computer center received the largest grant of the year from the Georgia Tech Foundation.' The name is on the wall. No copyright notice in the issue's text on SMARTech (OCR, searched in full); its masthead gives only the second-class mailing entry (some other issues do print one: October 1958, the 1961 and 1964 supplements). Used at the owner's decision, 1 December 2026, to take the archive's publications after 1930 (\"go ahead with archive photos\"); found 2 December 2026 (\"find more photos\")."},
    ],
    'w42706121': [
        {"file": "smartech-alumnus1959-02_p22_1", "year": 1959, "page": "https://repository.gatech.edu/handle/1853/51133", "credit": "The Georgia Tech Alumnus, February 1959 (vol. 37, no. 5), Georgia Tech Alumni Association (Georgia Tech Library, SMARTech)", "licence": "Public domain (published 1959 without a copyright notice)", "caption": "The dedication of the Radioisotopes and Bioengineering Laboratory (now the Cherry Emerson Building), 7 January 1959, from the Georgia Tech Alumnus, February 1959.", "note": "p.22; caption 'Part of the crowd that attended the dedication of Tech's new Radioisotopes and Bioengineering Building (background).' The text puts it at the corner of Sixth and Plum Streets: Plum Street still runs past the Cherry Emerson Building (1959), and Ferst Drive follows old Sixth Street there; no other building of the 1950s stands at that corner. No copyright notice in the issue's text on SMARTech (OCR, searched in full); its masthead gives only the second-class mailing entry (some other issues do print one: October 1958, the 1961 and 1964 supplements). Used at the owner's decision, 1 December 2026, to take the archive's publications after 1930 (\"go ahead with archive photos\"); found 2 December 2026 (\"find more photos\")."},
    ],
    'r302115': [
        {"file": "smartech-alumnus1959-02_p23_1", "year": 1959, "page": "https://repository.gatech.edu/handle/1853/51133", "credit": "The Georgia Tech Alumnus, February 1959 (vol. 37, no. 5), Georgia Tech Alumni Association (Georgia Tech Library, SMARTech)", "licence": "Public domain (published 1959 without a copyright notice)", "caption": "Tech's new Classroom Building (the Skiles Classroom Building), nearly finished, from the Georgia Tech Alumnus, February 1959.", "note": "p.23; caption 'Next in line for dedication is Tech's new Classroom Building. Estimated date: July.' Skiles is the William Vernon Skiles Classroom Building of 1959 (preservation plan), with these open galleries. No copyright notice in the issue's text on SMARTech (OCR, searched in full); its masthead gives only the second-class mailing entry (some other issues do print one: October 1958, the 1961 and 1964 supplements). Used at the owner's decision, 1 December 2026, to take the archive's publications after 1930 (\"go ahead with archive photos\"); found 2 December 2026 (\"find more photos\")."},
    ],
    'lost-shop1': [
        {"file": "smartech-archive-014837", "year": 1888, "page": "https://repository.gatech.edu/handle/1853/014837", "credit": "Georgia Tech Archives (Georgia Tech Library, SMARTech, uac375_VA-0010)", "licence": "Public domain (an unpublished photograph by an unknown photographer, made about 1888: more than 120 years ago)", "caption": "The Shop (left, with its clock tower) and the Academic Building, now Tech Tower, about 1888.", "note": "SMARTech 1853/014837 'Georgia Institute of Technology. Old Campus.', circa 1888; abstract 'Photo of a photo, construction of the Administration Building and dedication ceremony'. Printed caption 'GEORGIA SCHOOL OF TECHNOLOGY.' The two buildings are the two of 1888; the Shop burned in 1892. No photographer recorded; an unpublished work of unknown authorship is public domain 120 years after creation (US). Found 2 December 2026 (owner: 'search literally everywhere')."},
        {"file": "smartech-archive-06102", "year": 1888, "page": "https://repository.gatech.edu/handle/1853/06102", "credit": "Georgia Tech Archives (Georgia Tech Library, SMARTech, MS145)", "licence": "Public domain (made in 1888 by an unknown photographer: more than 120 years ago)", "caption": "“Original Plant, 1888: Shops Building, Academic Building”: the Shop (left) and Tech Tower, with students in front (the buildings partly retouched).", "note": "SMARTech 1853/06102, 1888, creator 'Unknown'; abstract: 'appears to be a composite of a real photograph of students and faculty in the foreground, and a sketch or retouched image of the Academic Building and the Shop Building in the background.' The caption names the buildings left to right."},
        {"file": "ahc-athpc-13", "year": 1890, "page": "https://dlg.usg.edu/record/geh_athpc_13", "credit": "Atlanta History Photograph Collection, Kenan Research Center, Atlanta History Center (via the Digital Library of Georgia)", "licence": "Public domain (No Copyright – United States, as the Atlanta History Center marks it)", "caption": "The Shop (left, with its clock tower) and the Academic Building (Tech Tower), the campus's first two buildings, about 1890.", "note": "Digital Library of Georgia geh_athpc_13, dated 1890; rights statement NoC-US (rightsstatements.org). Image from album.atlantahistorycenter.com (600 px; some carry the Center's watermark). Description: 'View of the first two buildings built on the campus'. Found 2 December 2026 (owner: 'search literally everywhere', 'all photos possible')."},
    ],
    'w42706709': [
        {"file": "ahc-athpc-298", "year": 1895, "page": "https://dlg.usg.edu/record/geh_athpc_298", "credit": "Atlanta History Photograph Collection, Kenan Research Center, Atlanta History Center (via the Digital Library of Georgia)", "licence": "Public domain (No Copyright – United States, as the Atlanta History Center marks it)", "caption": "The Academic Building (Tech Tower), designed by Bruce & Morgan, about 1895.", "note": "Digital Library of Georgia geh_athpc_298, dated 1895; rights statement NoC-US (rightsstatements.org). Image from album.atlantahistorycenter.com (600 px; some carry the Center's watermark). Description: 'View of the Academic Building, designed by the architectural firm of Bruce & Morgan'. Found 2 December 2026 (owner: 'search literally everywhere', 'all photos possible')."},
        {"file": "ahc-athpc-1019", "year": 1903, "page": "https://dlg.usg.edu/record/geh_athpc_1019", "credit": "Atlanta History Photograph Collection, Kenan Research Center, Atlanta History Center (via the Digital Library of Georgia)", "licence": "Public domain (No Copyright – United States, as the Atlanta History Center marks it)", "caption": "Tech Tower and the buildings to its west across the quadrangle, 1903.", "note": "Digital Library of Georgia geh_athpc_1019, dated 1903; rights statement NoC-US (rightsstatements.org). Image from album.atlantahistorycenter.com (600 px; some carry the Center's watermark). Description: 'View of the Georgia Tech campus including the main building and three buildings to the west'. Creator: Gravure Illustration Company (Chicago). Found 2 December 2026 (owner: 'search literally everywhere', 'all photos possible')."},
        {"file": "ahc-athpc-1667", "year": 1908, "page": "https://dlg.usg.edu/record/geh_athpc_1667", "credit": "Atlanta History Photograph Collection, Kenan Research Center, Atlanta History Center (via the Digital Library of Georgia)", "licence": "Public domain (No Copyright – United States, as the Atlanta History Center marks it)", "caption": "Tech Tower above the campus's newer buildings, with a motor car on North Avenue, 1908.", "note": "Digital Library of Georgia geh_athpc_1667, dated 1908; rights statement NoC-US (rightsstatements.org). Image from album.atlantahistorycenter.com (600 px; some carry the Center's watermark). Description: 'View of buildings on the campus ... with Tech Tower in the background'. Found 2 December 2026 (owner: 'search literally everywhere', 'all photos possible')."},
        {"file": "loc-pan-6a03552", "year": 1909, "page": "https://www.loc.gov/item/2007662065/", "credit": "Haines Photo Co., Conneaut, Ohio (Library of Congress, Prints and Photographs Division, Panoramic Photographs)", "licence": "Public domain (published 1909; the Library of Congress: no known restrictions on publication)", "caption": "Panorama of the campus across the quadrangle, with Tech Tower at the centre, 1909 (“Atlanta School of Technology”).", "note": "LoC 2007662065, 'Atlanta School of Technology, Atlanta, Ga.', c1909; copyright deposit by Haines Photo Co., 2 January 1909 (published before 1931: public domain in the US). Only Tech Tower is tagged; the other buildings are not identified here. Found 2 December 2026."},
    ],
    'r3178620': [
        {"file": "smartech-technique1966-10-21_p8_1", "year": 1966, "page": "https://repository.gatech.edu/handle/1853/77590", "credit": "The Technique, 21 October 1966 (publicity image; Georgia Tech Library, SMARTech)", "licence": "Public domain (published 1966 without a copyright notice)", "caption": "“Campus skyscraper”: a publicity image (apparently a rendering) of the library annex, now Crosland Tower, printed when it was dedicated in October 1966.", "note": "The Technique, 21 October 1966, p.8; caption 'CAMPUS SKYSCRAPER. The new library annex, dedicated in a stirring ceremony yesterday, marks a new era in campus expansion, upward rather than inward.' Credited 'publicity photo'; the trees and figures look drawn. The catalogue dates the tower 1968 (the year it opened); this is the building as designed. No copyright notice in the issue's text."},
        {"file": "smartech-technique1968-02-02_p6_2", "year": 1968, "page": "https://repository.gatech.edu/handle/1853/78389", "credit": "Childress, The Technique, 2 February 1968 (Georgia Tech Library, SMARTech)", "licence": "Public domain (published 1968 without a copyright notice)", "caption": "The graduate library addition (Crosland Tower) under construction, with its round entrance canopy, February 1968.", "note": "The Technique, 2 February 1968, p.6; caption 'GRADUATE LIBRARY ADDITION'. No copyright notice in the issue's text."},
    ],
    'r3178627': [
        {"file": "dlg-usg-summary1966_p60_1", "year": 1966, "page": "https://dlg.usg.edu/record/dlg_ggpd_y-ga-bu500-pr4-bp1-bs9-b1965-h66", "credit": "The System Summary, University System of Georgia, 1966 (Georgia Government Publications, Digital Library of Georgia)", "licence": "Public domain (a Georgia government publication; No Copyright – United States, as the Digital Library of Georgia marks it)", "caption": "A rendering (architect's model) of the Space Science and Technology Center's buildings on Hemphill Avenue, 1966: Building No. 1 on the left, under construction; No. 2 on the right.", "note": "The System Summary, 1966 volume, PDF p.60, 'SPACE SCIENCE AND TECHNOLOGY CENTER': 'Illustrated above are the three principal buildings ... being constructed on the corners of Hemphill Avenue and Uncle Heinie Way ... Building No. 1 (left) is now under construction ... Building No. 2 (right) is in the advanced planning stage ... Building No. 3 (center) ...' Architect John W. Cherry. Tagged to the Weber Space Science and Technology buildings (the center's later name). Found 2 December 2026."},
    ],
    'r3178625': [
        {"file": "dlg-usg-summary1966_p60_1", "year": 1966, "page": "https://dlg.usg.edu/record/dlg_ggpd_y-ga-bu500-pr4-bp1-bs9-b1965-h66", "credit": "The System Summary, University System of Georgia, 1966 (Georgia Government Publications, Digital Library of Georgia)", "licence": "Public domain (a Georgia government publication; No Copyright – United States, as the Digital Library of Georgia marks it)", "caption": "A rendering (architect's model) of the Space Science and Technology Center's buildings on Hemphill Avenue, 1966: Building No. 1 on the left, under construction; No. 2 on the right.", "note": "The System Summary, 1966 volume, PDF p.60, 'SPACE SCIENCE AND TECHNOLOGY CENTER': 'Illustrated above are the three principal buildings ... being constructed on the corners of Hemphill Avenue and Uncle Heinie Way ... Building No. 1 (left) is now under construction ... Building No. 2 (right) is in the advanced planning stage ... Building No. 3 (center) ...' Architect John W. Cherry. Tagged to the Weber Space Science and Technology buildings (the center's later name). Found 2 December 2026."},
    ],
    'w179223077': [
        {"file": "dlg-usg-summary1967_p76_1", "year": 1967, "page": "https://dlg.usg.edu/record/dlg_ggpd_y-ga-bu500-pr4-bp1-bs9-b1967", "credit": "The System Summary, University System of Georgia, 1967 (Georgia Government Publications, Digital Library of Georgia)", "licence": "Public domain (a Georgia government publication; No Copyright – United States, as the Digital Library of Georgia marks it)", "caption": "A rendering of the civil engineering building (now the Mason Building) under construction, 1967; architects L. H. Swayze.", "note": "The System Summary, 1967 volume, PDF p.76; caption 'The civil engineering building being constructed on the campus of the Georgia Institute of Technology will contain 93,750 square feet of space. Architects are L. H. Swayze, Atlanta. Beers Construction Company, Atlanta, is the general contractor.' The Mason Building is Georgia Tech's civil engineering building (1969). An architect's rendering. Found 2 December 2026."},
    ],
}

LOCAL_REJECTED = {
    'smartech-bp1917-campus_p15_1': 'same photograph as the July 1916 Bulletin view (bulletinofgeorgi1916geor p. n20), which is used instead',
    'smartech-bp1914_p2_1': "The Shops are named in the photograph's printed labels but are almost hidden behind trees between the Electrical Building and the Academic Building",
    'smartech-bp1919-campus_p10_1': 'same photograph as the 1920 Blue Print Mechanical Building (used)',
    'smartech-bp1916_p14_1': 'YMCA view with the printed label "The Rockefeller Y.M.C.A. Building", probably the July 1911 Bulletin photograph already used; the building already has 5',
    'smartech-bp1916_p18_1': 'same photograph as the hospital in the Bulletins of 1911 and July 1913 (already used, from Commons)',
    'smartech-bp1917-campus_p16_1': 'same photograph as the 1916 Blue Print YMCA view',
    'smartech-bp1917-campus_p18_1': 'same frontal view as the hospital in the Bulletins of 1918 and July 1921 (the 1921 one already used, from Commons)',
}


# ------------------------------------------------------------------------------- fetching
_last = {}


def fetch(url, params=None):
    if params: url += ('&' if '?' in url else '?') + urllib.parse.urlencode(params)
    host = urllib.parse.urlsplit(url).hostname
    for attempt in range(8):
        dt = time.time() - _last.get(host, 0)
        if dt < GAP.get(host, 1.5): time.sleep(GAP.get(host, 1.5) - dt)
        _last[host] = time.time()
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': 'application/json'})
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.loads(r.read())
        except urllib.error.HTTPError as e:
            if e.code not in (429, 500, 502, 503, 504): raise
            ra = e.headers.get('Retry-After')
            wait = min(int(ra) if ra and ra.isdigit() else 15 * (attempt + 1), 120)
            print(f'  {e.code}, waiting {wait}s', flush=True); time.sleep(wait)
        except (urllib.error.URLError, TimeoutError) as e:
            print('  retry', e, flush=True); time.sleep(10 * (attempt + 1))
    raise RuntimeError('gave up on ' + url)


def plain(s):
    s = re.sub(r'<[^>]+>', ' ', str(s) if s is not None else '')
    return re.sub(r'\s+', ' ', html.unescape(s)).strip()


def upload_url(u):
    """Commons thumbnail URL on upload.wikimedia.org, without the tracking query."""
    u = u.split('?')[0]
    return u.replace('https://thumb.wikimedia.org/', 'https://upload.wikimedia.org/')


def first_year(s):
    ys = [int(y) for y in re.findall(r'(?<!\d)(1[89]\d\d|20[0-2]\d)(?!\d)', s or '')]
    return min(ys) if ys else None


def commons_info(titles):
    """title -> metadata, with the ~1280 px and ~400 px image URLs."""
    out = {}
    titles = sorted(set(titles))
    for k in range(0, len(titles), 50):
        chunk = '|'.join(titles[k:k + 50])
        big = fetch(COMMONS, {'action': 'query', 'titles': chunk, 'prop': 'imageinfo', 'iiprop': 'url|extmetadata|size|mime',
                              'iiurlwidth': 1280, 'format': 'json', 'formatversion': 2})
        small = fetch(COMMONS, {'action': 'query', 'titles': chunk, 'prop': 'imageinfo', 'iiprop': 'url',
                                'iiurlwidth': 500, 'format': 'json', 'formatversion': 2})
        thumbs = {p['title']: (p.get('imageinfo') or [{}])[0] for p in small.get('query', {}).get('pages', [])}  # 500 px
        norm = {n['to']: n['from'] for n in big.get('query', {}).get('normalized', [])}
        for p in big.get('query', {}).get('pages', []):
            ii = (p.get('imageinfo') or [None])[0]
            if not ii:
                print('  missing on Commons:', p['title']); continue
            m = {k2: plain(v.get('value')) for k2, v in ii.get('extmetadata', {}).items()}
            t400 = thumbs.get(p['title'], {})
            out[norm.get(p['title'], p['title'])] = {
                'src': upload_url(ii.get('thumburl') or ii['url']),
                'thumb': upload_url(t400.get('thumburl') or t400.get('url') or ii.get('thumburl') or ii['url']),
                'page': ii.get('descriptionurl', ''),
                'licence': m.get('LicenseShortName', ''),
                'date': m.get('DateTimeOriginal', ''),
                'artist': m.get('Artist', ''),
                'credit': m.get('Credit', ''),
            }
    return out


def loc_info(item):
    d = fetch(f'https://www.loc.gov/item/{item}/', {'fo': 'json'})
    it = d['item']
    files = [f for r in d.get('resources', []) for fs in r.get('files', []) for f in fs if f.get('mimetype') == 'image/jpeg']
    def near(w): return min(files, key=lambda f: abs((f.get('width') or 0) - w))['url']
    names = [plain(n) for n in it.get('contributor_names', []) or []]
    return {'src': near(1024), 'thumb': near(400), 'page': f'https://www.loc.gov/item/{item}/',
            'licence': plain(it.get('rights_advisory') or ''), 'date': plain(str(it.get('date') or '')),
            'artist': '; '.join(names), 'credit': 'Library of Congress'}


def tidy_credit(meta):
    """'author, source, Wikimedia Commons' from the file's author and source fields."""
    a = meta['artist']
    a = re.sub(r'^(Unknown author\s*)+$', 'Unknown author', a)
    if a.lower() in ('', 'unknown', 'unknown author'): a = ''
    c = re.sub(r'https?://\S+(\s+(on|from|as seen on|at)(?=\s|$))?', '', meta['credit'])
    c = re.sub(r'\s+,', ',', re.sub(r'\s+', ' ', c)).strip(' ;,.')
    if re.match(r'(own work|transferred from)', c, re.I): c = ''
    a, c = (re.sub(r'\b[a-z]{1,3}:(?=[A-Z])', '', x) for x in (a, c))  # wiki-link prefixes such as en:
    parts = [x for x in (a, c) if x]
    return ', '.join(parts + ['Wikimedia Commons']) if parts else 'Unknown photographer, Wikimedia Commons'


def main():
    site = sys.argv[1] if len(sys.argv) > 1 else 'gatech'
    blds = json.load(open(os.path.join(ROOT, 'tools', 'data', 'gt_buildings.json')))
    ids = {b['id'] for b in blds}
    built = {b['id']: b.get('built') for b in blds}
    bad = set(MANUAL) - ids
    if bad: sys.exit(f'unknown building ids: {sorted(bad)}')
    files = [p['file'] for ps in MANUAL.values() for p in ps if 'file' in p]
    info = commons_info(files)
    for ps in MANUAL.values():
        for p in ps:
            if 'loc' in p and p['loc'] not in info: info[p['loc']] = loc_info(p['loc'])
    out = {}
    bad = set(LOCAL) - ids
    if bad: sys.exit(f'unknown building ids in LOCAL: {sorted(bad)}')
    for rid, ps in list(MANUAL.items()) + [(k, None) for k in LOCAL if k not in MANUAL]:
        ps = ps or []
        rows = []
        for p in ps:
            key = p.get('file') or p.get('loc')
            meta = info.get(key)
            if not meta:
                print('  skipped (no metadata):', key); continue
            year = p['year_fixed'] if 'year_fixed' in p else (first_year(meta['date']) or p.get('year'))
            credit = p.get('credit') or (tidy_credit(meta) if 'file' in p else f"{meta['artist']}, Library of Congress".lstrip(', '))
            if not meta['licence']:
                print('  skipped (no licence stated):', key); continue
            if year and built.get(rid) and year < built[rid] - 1:
                print(f'  note: {key} ({year}) is dated before {rid} was built ({built[rid]}); kept by the exception noted in MANUAL')
            rows.append([meta['src'], meta['page'], credit, meta['licence'], year, p['caption'], meta['thumb']])
        seen = set()
        rows = [r for r in rows if not (r[1] in seen or seen.add(r[1]))]
        for p in LOCAL.get(rid, []):   # the cut-out photographs (second section), kept as recorded
            if len(rows) < MAX:
                rows.append([f"img/hist/{p['file']}.jpg", p['page'], p['credit'], p['licence'], p['year'], p['caption'],
                             f"img/hist/{p['file']}_s.jpg"])
        rows.sort(key=lambda r: r[4] or 9999)
        if rows: out[rid] = rows[:MAX]
    fn = os.path.join(ROOT, site, 'data', 'histphotos.json')
    with open(fn, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
        f.write('\n')
    years = [r[4] for v in out.values() for r in v if r[4]]
    print(f'wrote {fn}: {sum(len(v) for v in out.values())} photographs for {len(out)} buildings'
          + (f', {min(years)}-{max(years)}' if years else ''))


if __name__ == '__main__':
    main()
