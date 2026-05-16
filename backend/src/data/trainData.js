const trains = [
    {
        id: "12601",
        name: "Mangaluru Mail",
        type: "Superfast",
        route: [
            { stationCode: "MAS", km: 0, scheduledArr: "START", scheduledDep: "20:10" },
            { stationCode: "AJJ", km: 69, scheduledArr: "21:08", scheduledDep: "21:10" },
            { stationCode: "KPD", km: 130, scheduledArr: "21:58", scheduledDep: "22:00" },
            { stationCode: "JTJ", km: 214, scheduledArr: "23:23", scheduledDep: "23:25" },
            { stationCode: "SA", km: 335, scheduledArr: "00:52", scheduledDep: "00:55" },
            { stationCode: "ED", km: 394, scheduledArr: "01:50", scheduledDep: "02:00" },
            { stationCode: "TUP", km: 445, scheduledArr: "02:43", scheduledDep: "02:45" },
            { stationCode: "CBE", km: 495, scheduledArr: "03:37", scheduledDep: "03:40" },
            { stationCode: "PGT", km: 551, scheduledArr: "04:42", scheduledDep: "04:45" },
        ],
        direction: "DOWN" // Away from MAS
    },
    {
        id: "12602",
        name: "Chennai Mail",
        type: "Superfast",
        route: [
            { stationCode: "PGT", km: 0, scheduledArr: "START", scheduledDep: "19:35" },
            { stationCode: "CBE", km: 56, scheduledArr: "20:37", scheduledDep: "20:40" },
            { stationCode: "TUP", km: 106, scheduledArr: "21:28", scheduledDep: "21:30" },
            { stationCode: "ED", km: 157, scheduledArr: "22:20", scheduledDep: "22:30" },
            { stationCode: "SA", km: 216, scheduledArr: "23:22", scheduledDep: "23:25" },
            { stationCode: "JTJ", km: 337, scheduledArr: "00:53", scheduledDep: "00:55" },
            { stationCode: "KPD", km: 421, scheduledArr: "02:08", scheduledDep: "02:10" },
            { stationCode: "AJJ", km: 482, scheduledArr: "03:03", scheduledDep: "03:05" },
            { stationCode: "MAS", km: 551, scheduledArr: "04:30", scheduledDep: "END" },
        ],
        direction: "UP" // Towards MAS
    }
];

const stations = {
    "MAS": { name: "MGR Chennai Central", lat: 13.0827, lng: 80.2707 },
    "AJJ": { name: "Arakkonam Junction", lat: 13.0850, lng: 79.6677 },
    "KPD": { name: "Katpadi Junction", lat: 12.9692, lng: 79.1394 },
    "JTJ": { name: "Jolarpettai Junction", lat: 12.5623, lng: 78.5772 },
    "SA": { name: "Salem Junction", lat: 11.6693, lng: 78.1189 },
    "ED": { name: "Erode Junction", lat: 11.3410, lng: 77.7172 },
    "TUP": { name: "Tiruppur", lat: 11.1085, lng: 77.3411 },
    "CBE": { name: "Coimbatore Junction", lat: 11.0168, lng: 76.9558 },
    "PGT": { name: "Palakkad Junction", lat: 10.7867, lng: 76.6547 }
};

const levelCrossings = [
    { id: "LC1", name: "Thiruvalangadu Gate", km: 58, section: "MAS-AJJ" },
    { id: "LC2", name: "Latheri Gate", km: 145, section: "KPD-JTJ" },
    { id: "LC3", name: "Sankaridurg Gate", km: 360, section: "SA-ED" }
];

module.exports = { trains, stations, levelCrossings };
