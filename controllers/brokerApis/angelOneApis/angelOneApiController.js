const { dd_broker } = require("../../../models/broker/brokerModel");
const { dd_user_configurations } = require("../../../util/associations");
const { errorResponse, successResponse } = require("../../errorhandler/responseHandler");
const { convertToUnits } = require("../../reuse/conversion");
const fetch = require('node-fetch');
const { getLtpStockListByTokenSymbolsAngelOne } = require("../brokesltpMethods");
const { dd_ticker_list } = require("../../../models/symbolModels/symbolModel");
const { notificationQueue } = require("../../../checkQueue");



const angelOneCustomerLogin = async (req, res) => {

    try {
        const userId = convertToUnits(req.params.id)
        const { client_code ,password,totp,api_key } = req.body;
        const url = 'https://smartapi.angelone.in/publisher-login/validate-user';
        const headers = {
            "Accept": "*/*",
            "Content-Type": "application/x-www-form-urlencoded",
            "Cookie": "_gcl_au=1.1.996302322.1732625753; afUserId=b6f22e0d-45bb-42c7-a9ef-39fbd7f807ee-p; _tt_enable_cookie=1; _ttp=5Aw0Xj7SU5E7kuMxg5_JGuSvQ4O.tt.1; _fbp=fb.1.1732625755640.92371541380871170; _clck=qs9kj4%7C2%7Cfr7%7C0%7C1791; _gcl_gs=2.1.k1$i1732626568$u145810916; _gac_UA-1186489-17=1.1732626625.Cj0KCQiAgJa6BhCOARIsAMiL7V_ERD_4KCWdebyQF5eGl3eVQdH9ljSOwl7MCyZgqa0YKH-TOrtIozYaAp52EALw_wcB; _gcl_aw=GCL.1732626626.Cj0KCQiAgJa6BhCOARIsAMiL7V_ERD_4KCWdebyQF5eGl3eVQdH9ljSOwl7MCyZgqa0YKH-TOrtIozYaAp52EALw_wcB; WZRK_G=55a7f449757646ae874e373f8d3d9b15; rtab-aid=rtab-752a090c0aa74a49bcd3e84d23b83c88; TR-aid=4dbdcce6cb4e434db29f945bd4a59422; _gid=GA1.2.431697594.1733305487; AF_SYNC=1733305487592; prod_non_trade_access_token=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJhbmdlbCIsImV4cCI6MTczMzM5MTc1NSwiaWF0IjoxNzMzMzA1MzU1LCJ1c2VyRGF0YSI6eyJjb3VudHJ5X2NvZGUiOiIiLCJtb2Jfbm8iOiI5MzcwODA1ODQ1IiwidXNlcl9pZCI6IkFBQUE5MjE2NDUiLCJzb3VyY2UiOiIzIiwiYXBwX2lkIjoic3Bhcmstd2ViIiwiY3JlYXRlZF9hdCI6IjIwMjQtMTItMDRUMTU6MTI6MzUuNzY4NTI0ODQ3KzA1OjMwIiwiZGF0YUNlbnRlciI6IiJ9LCJ1c2VyX3R5cGUiOiJjbGllbnQiLCJ0b2tlbl90eXBlIjoibm9uX3RyYWRlX2FjY2Vzc190b2tlbiIsInNvdXJjZSI6IjMiLCJkZXZpY2VfaWQiOiI0NGQyZDA1OS1jOWEyLTQwN2YtOWY5My1kODFjMGY1MmFkOWQiLCJhY3QiOnt9LCJwcm9kdWN0cyI6eyJkZW1hdCI6eyJzdGF0dXMiOiJhY3RpdmUifSwibWYiOnsic3RhdHVzIjoiYWN0aXZlIn19fQ.KZpgCr0VU2mouL1644Hu-_aLjftMShMfC6AnqJkCJzc; prod_trade_access_token=eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX3R5cGUiOiJjbGllbnQiLCJ0b2tlbl90eXBlIjoidHJhZGVfYWNjZXNzX3Rva2VuIiwiZ21faWQiOjEwMiwic291cmNlIjoiMyIsImRldmljZV9pZCI6IjQ0ZDJkMDU5LWM5YTItNDA3Zi05ZjkzLWQ4MWMwZjUyYWQ5ZCIsImtpZCI6InRyYWRlX2tleV92MSIsIm9tbmVtYW5hZ2VyaWQiOjEwMiwicHJvZHVjdHMiOnsiZGVtYXQiOnsic3RhdHVzIjoiYWN0aXZlIn0sIm1mIjp7InN0YXR1cyI6ImFjdGl2ZSJ9fSwiaXNzIjoidHJhZGVfbG9naW5fc2VydmljZSIsInN1YiI6IkFBQUE5MjE2NDUiLCJleHAiOjE3MzMzOTE5NTIsIm5iZiI6MTczMzMwNTM3MiwiaWF0IjoxNzMzMzA1MzcyLCJqdGkiOiI1NGM2NmY2MS0zNGM1LTQ4N2YtYTQxOS04YTRlMGFkNmNhZTkiLCJUb2tlbiI6IiJ9.iDVUcI4KR5GlHhSic0QjaG22VUnNJvmuiz2fQAycpmrb771CsR_AX0-9RHpvfJMS5tetV0ZnCDAlPdLRaDv-emmfa7j0DJfg1R2n-sMU4kmt5b3987A-x_txW5yhffbZQiTOthkKKFFGVq1npQRRyG1ZRo9xUG7g8GoiuQ3whDI; ABUserCookie=eJzdVluP4koO/iujft4e5dqQfQNCQtJUpRNyrZdRruRWgYZASFb739eV7tGcoz2z0p7Ly0FCEJft+LM/2/WvJ3RKqjbHp6d/Piniglty8lKSn/7x5F3zC45pDvKV7RnrL+rKWRn4C16ZyDt8OcxC0MPuKk3z69U9NXkHyvlolomeVlZlGt5k8LgyrkbnyOnGeDGac+hvTOUrKJ1TETGlMqFZm2xAifoSU0JuOqEJyfDL48NQxYHGGfXpgZl0WvFo8vj9xuRTwR8dXeOig/EC/upE9G/ZzpRDAd+J7oFvowK9PhHMIqFL9iyjKR0sdcVbqs0b1VBlIW7TVjmTOThtbXtbGdVbAases53A5xgJs6+J6UfhegiFtoF4qlRclym99pngw5vgTDTbKHRaoillxvzVxoBqu0eu0SPV8ZDrATbAN3k3PEUSdg0O4hBfAZNVo4H5IAyPh9ukc9q0Ah+VqXzHGoqQxBkXYNVb0LFZjFwi9G3SKlwerlsWV0KVG+iOUeC0oaDVkeBPKa986M3FwPcsNGsCeTNqxHw0JCRn0CviwGZYOazbI2F5OvC1FWzHvWsPWIh6K4hkNPKNpWo10iMeUa2xwAZ8lJEItl3P4h1SqjRZgLl0nGvTkICfcwL/pwwwZuFH7SPROWfUqwqocxJEYH+FvDpltvMnhiUCH3FIWqPjlcL++krOx82F8z2Bnm57/kWSdrfnb/G+Lnp0KFGxeVl172YDhUtnZjp5ccmv5Z9KTeweZaDi35uaaiNj1eD+UmpCTKQz21Qoi0xXLiSQfhMX0X0hDjBQ+QMbVp0GUaCj2/TR1Jao4jikZnTvttRyUU/U4yOa1hS7ZklUsGH4gUZGfV4UIfdVbZXDVfLll/1ejl/fHPO4exhT+r5490KuzS5CsqnKF9fK+ytw6Kez7fC/CPR/JQWIUQLIAoKsSYgnsLvHgn+bwQv8R0/W2wHBcyoofErxbIdGRkynzWhbE/+TKLXNEdVskOrJ+wDJERQYqyuRVJxM6mbaB7aEAjSQ2oMi2DLYgI/+w7b7PjP6NvcVAR3YmdIn1O+jQC4JYPpVLDvzTnZ+ne2gWaBvAUMfhWwG/KyHOfDHU1YImEEcEJJn88GgWp3prUAOpsLmQAw5+GVeEl3p4kAuWE5nrCyuDvMRI+F/N0ab71YsRpG1pOVuZZiz8F65IqD/uVuAPAha/LcaOB3Bx3umN4yAPNaRgGkEueAm+M/DHJTYHIxc+2EdOClynRbpWoMpLonbsPd7n3N2bpCvlep7qSG9OrLe7spDlXJ2HeuC4HsdNu/0Vk1CYa/G9EwvyWLBb67Ot1XIPSvO7nwvTHSQ+7z3OdJt1FX7lu2dWL0/55QW8aLmVLM48o7QPV+RJzW0lxNRWS5Wz49v/SOQx7IoEmJXrtWXzeurpun+O9+dbccZdZ44J+Xh6YvjUj9VN1scStUAtv98Xv75dE+pT+E7xdovVhPN+s8+H/6qWRB/2n6PA1pNDsXowc4Sgb+xVZVQrSOhObcF2vyg5B+gIoenI+yO301FEdbthGEVw0qGdYpLtpKRuwIqHgWgIodrswHMPApMitx5rf+ailZ+kwyKvOXjhK13R79P0Zui5o9h7KJp1b+7GYpr66ZfdppnNSRaDAEedqPmPPNHbnAMzX1fP3duuR0yMzxN1eVovK1H9HreilWcxUf00NCmv2ZXV+lfVAmvC7O832+k5bJkJ/TO+owW4gsta0nfbzbYviWDuucWhdT1u7u1XDQbfx8VmvXcs+Wt5Tl4YkQ0MqAit1yKisjJisSGctuehjzbPtISjn4I3i4npvtDYF2y/OKOZ3aJBenhllzTS5V8mDLtfXXtP842bZV3/eaUzRde+CgC3C/YRTi5QBQXJsX6dj8L4m5+c7A9uPCsIxYizwn//g8nJ8WT; ShowMpin=1733348752122; isProfileV2=false; cto_bundle=HyAxVV9ua3JsMXAwdGtIaEpMSEpJT3NWJTJCQzJ2SFZaQyUyQnpZbCUyQjJ1VHA3eklBRmlyNGtZa29mNlM2aGs1bXUlMkZ4TGJmaVNrSDdkVklqNWFtaXNTJTJCVmtqcW9YZHozbkoyNWkzcXA2JTJCQU9HemVkNElsRlpDTm8zTFQlMkZtNDJiOVZpVGpqd3dSeVd1NUNBQSUyRjZkTG9TbFglMkZYajhzRXowYXAxclI4NnhqNHZBWlFBSEYzd3ROUnNGYjVMbExqWGV2NmNYMXN2T2RtVW92T0klMkZHVyUyRlE1SkppanV5SUdKV212bE51TGdXdGNwOENGZE0zNWE5dnRWa2NBJTJCdktSMXRRTDh3STV6QnEyQ1hYUTR3R0d1VFRKQ0kyRVNUdlcxc2hiemJWZk5XS2dTUVpOZmpNQWhSYyUzRA; api_key=ud748TlJ; redirect=j%3A%7B%22id%22%3Anull%2C%22appname%22%3A%22DozenDiamondsKosh%22%2C%22appiconpath%22%3A%22%22%2C%22redirecturl%22%3A%22https%3A%2F%2Fdozendiamonds.com%22%2C%22description%22%3A%22des%22%7D; _uetsid=65e204f0b22411efaffb0b5f8365d233; _uetvid=c64cf900abf511ef857d55b8ba24b8c6; _ga=GA1.2.1467372255.1732625754; _ga_CDX93S7LDP=GS1.1.1733309126.8.0.1733309128.58.0.0; _csrf=S27CwZuZ96MzZ7aoLZaKi43s; express.sid=s%3Ad11i1OEYWEnQBZV4dFmi0ikeyxc9myUt.A3IRwPywuhIQMHCy9wkwjnfWQ3lTNqcQ%2FjCqRKUlHvs; WZRK_S_W6Z-864-9R6Z=%7B%22p%22%3A4%2C%22s%22%3A1733309969%2C%22t%22%3A1733311276%7D"
          
        }

          const requestBody = new URLSearchParams();
          requestBody.append('client_code', client_code);
          requestBody.append('password', password);
          requestBody.append('totp', totp);
     

        // const data = await fetchFromAPI("POST",url, headers, );
        const response = await fetch(url, {
            method: 'POST',
            headers: headers,
            body: requestBody,
            maxBodyLength: Infinity,
        });


        const data = await response.json();
            console.log("data", data);
            
        if (data?.status == "302") {

            const isBrokerIdPresent = await dd_broker.findOne({ where: { reg_id: userId, broker_name: "AngelOne" }, raw: true })
            if (isBrokerIdPresent == null) {
                const brokerDetail = await dd_broker.create({
                    broker_name: "AngelOne",
                    reg_id: userId,
                    broker_api_credentials: {
                        client_code:client_code,
                        password:password,
                        totp:totp,
                        api_key :api_key 

                    },
                    broker_other_details: {
                        jwtToken: data?.data?.jwtToken,
                        refreshToken: data?.data?.refreshToken,
                        feedToken: data?.data?.feedToken
                    }
                })

                const isBrokerIdUpdated = await dd_user_configurations.update({ broker_id: brokerDetail.dataValues?.broker_id }, { where: { reg_id: userId } })

                 await notificationQueue.add(
                    `notification:${userId}`,
                    { delay: 20 * 60 * 60 * 1000  },
                    
                  );
            } else {
                const updatedBrokerDetail = await dd_broker.update(
                    {
                        broker_api_credentials: {
                        client_code:client_code,
                        password:password,
                        totp:totp,
                        api_key :api_key 
                        },
                        broker_other_details: {
                            jwtToken: data?.data?.jwtToken,
                            refreshToken: data?.data?.refreshToken,
                            feedToken: data?.data?.feedToken
                        }
                    },
                    {
                        where: { reg_id:userId, broker_name: "AngelOne" },
                    }
                );
                 await notificationQueue.add(
                    `notification:${userId}`,
                    { delay: 20 * 60 * 60 * 1000  },
                    
                  );
            }
            return successResponse(res, 200, "Success", { broker_name: "AngelOne" })

        } else {
            return errorResponse(res, 400, data?.data, data?.status?.data)
        }
    }
    catch (err) {
        console.log(err);
        
        return errorResponse(res, 500, "Internal Server Error", {
            code: "SERVER_ERROR",
            description: "An unexpected error occurred on the server.",
            suggestion:
                "Please try again later or contact support if the issue persists.",
        }, err.message)

    }
}

const angelOneCustomerProfile = async(req, res) => {
    try {
        const userId = req.params.id;
        const accessToken = await dd_broker.findOne({ where: { reg_id: userId, broker_name: "AngelOne" }, raw: true });
        const token = accessToken?.broker_other_details?.jwtToken;
        const apiKey = accessToken?.broker_api_credentials?.api_key;
        const url = 'https://apiconnect.angelone.in/rest/secure/angelbroking/user/v1/getProfile';
        const headers = {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
            'X-PrivateKey': `${apiKey}`,
            'Accept': 'application/json',
           "Cookie": "_gcl_au=1.1.996302322.1732625753; afUserId=b6f22e0d-45bb-42c7-a9ef-39fbd7f807ee-p; _tt_enable_cookie=1; _ttp=5Aw0Xj7SU5E7kuMxg5_JGuSvQ4O.tt.1; _fbp=fb.1.1732625755640.92371541380871170; _clck=qs9kj4%7C2%7Cfr7%7C0%7C1791; _gcl_gs=2.1.k1$i1732626568$u145810916; _gac_UA-1186489-17=1.1732626625.Cj0KCQiAgJa6BhCOARIsAMiL7V_ERD_4KCWdebyQF5eGl3eVQdH9ljSOwl7MCyZgqa0YKH-TOrtIozYaAp52EALw_wcB; _gcl_aw=GCL.1732626626.Cj0KCQiAgJa6BhCOARIsAMiL7V_ERD_4KCWdebyQF5eGl3eVQdH9ljSOwl7MCyZgqa0YKH-TOrtIozYaAp52EALw_wcB; WZRK_G=55a7f449757646ae874e373f8d3d9b15; rtab-aid=rtab-752a090c0aa74a49bcd3e84d23b83c88; TR-aid=4dbdcce6cb4e434db29f945bd4a59422; _gid=GA1.2.431697594.1733305487; AF_SYNC=1733305487592; prod_non_trade_access_token=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJhbmdlbCIsImV4cCI6MTczMzM5MTc1NSwiaWF0IjoxNzMzMzA1MzU1LCJ1c2VyRGF0YSI6eyJjb3VudHJ5X2NvZGUiOiIiLCJtb2Jfbm8iOiI5MzcwODA1ODQ1IiwidXNlcl9pZCI6IkFBQUE5MjE2NDUiLCJzb3VyY2UiOiIzIiwiYXBwX2lkIjoic3Bhcmstd2ViIiwiY3JlYXRlZF9hdCI6IjIwMjQtMTItMDRUMTU6MTI6MzUuNzY4NTI0ODQ3KzA1OjMwIiwiZGF0YUNlbnRlciI6IiJ9LCJ1c2VyX3R5cGUiOiJjbGllbnQiLCJ0b2tlbl90eXBlIjoibm9uX3RyYWRlX2FjY2Vzc190b2tlbiIsInNvdXJjZSI6IjMiLCJkZXZpY2VfaWQiOiI0NGQyZDA1OS1jOWEyLTQwN2YtOWY5My1kODFjMGY1MmFkOWQiLCJhY3QiOnt9LCJwcm9kdWN0cyI6eyJkZW1hdCI6eyJzdGF0dXMiOiJhY3RpdmUifSwibWYiOnsic3RhdHVzIjoiYWN0aXZlIn19fQ.KZpgCr0VU2mouL1644Hu-_aLjftMShMfC6AnqJkCJzc; prod_trade_access_token=eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX3R5cGUiOiJjbGllbnQiLCJ0b2tlbl90eXBlIjoidHJhZGVfYWNjZXNzX3Rva2VuIiwiZ21faWQiOjEwMiwic291cmNlIjoiMyIsImRldmljZV9pZCI6IjQ0ZDJkMDU5LWM5YTItNDA3Zi05ZjkzLWQ4MWMwZjUyYWQ5ZCIsImtpZCI6InRyYWRlX2tleV92MSIsIm9tbmVtYW5hZ2VyaWQiOjEwMiwicHJvZHVjdHMiOnsiZGVtYXQiOnsic3RhdHVzIjoiYWN0aXZlIn0sIm1mIjp7InN0YXR1cyI6ImFjdGl2ZSJ9fSwiaXNzIjoidHJhZGVfbG9naW5fc2VydmljZSIsInN1YiI6IkFBQUE5MjE2NDUiLCJleHAiOjE3MzMzOTE5NTIsIm5iZiI6MTczMzMwNTM3MiwiaWF0IjoxNzMzMzA1MzcyLCJqdGkiOiI1NGM2NmY2MS0zNGM1LTQ4N2YtYTQxOS04YTRlMGFkNmNhZTkiLCJUb2tlbiI6IiJ9.iDVUcI4KR5GlHhSic0QjaG22VUnNJvmuiz2fQAycpmrb771CsR_AX0-9RHpvfJMS5tetV0ZnCDAlPdLRaDv-emmfa7j0DJfg1R2n-sMU4kmt5b3987A-x_txW5yhffbZQiTOthkKKFFGVq1npQRRyG1ZRo9xUG7g8GoiuQ3whDI; ABUserCookie=eJzdVluP4koO/iujft4e5dqQfQNCQtJUpRNyrZdRruRWgYZASFb739eV7tGcoz2z0p7Ly0FCEJft+LM/2/WvJ3RKqjbHp6d/Piniglty8lKSn/7x5F3zC45pDvKV7RnrL+rKWRn4C16ZyDt8OcxC0MPuKk3z69U9NXkHyvlolomeVlZlGt5k8LgyrkbnyOnGeDGac+hvTOUrKJ1TETGlMqFZm2xAifoSU0JuOqEJyfDL48NQxYHGGfXpgZl0WvFo8vj9xuRTwR8dXeOig/EC/upE9G/ZzpRDAd+J7oFvowK9PhHMIqFL9iyjKR0sdcVbqs0b1VBlIW7TVjmTOThtbXtbGdVbAases53A5xgJs6+J6UfhegiFtoF4qlRclym99pngw5vgTDTbKHRaoillxvzVxoBqu0eu0SPV8ZDrATbAN3k3PEUSdg0O4hBfAZNVo4H5IAyPh9ukc9q0Ah+VqXzHGoqQxBkXYNVb0LFZjFwi9G3SKlwerlsWV0KVG+iOUeC0oaDVkeBPKa986M3FwPcsNGsCeTNqxHw0JCRn0CviwGZYOazbI2F5OvC1FWzHvWsPWIh6K4hkNPKNpWo10iMeUa2xwAZ8lJEItl3P4h1SqjRZgLl0nGvTkICfcwL/pwwwZuFH7SPROWfUqwqocxJEYH+FvDpltvMnhiUCH3FIWqPjlcL++krOx82F8z2Bnm57/kWSdrfnb/G+Lnp0KFGxeVl172YDhUtnZjp5ccmv5Z9KTeweZaDi35uaaiNj1eD+UmpCTKQz21Qoi0xXLiSQfhMX0X0hDjBQ+QMbVp0GUaCj2/TR1Jao4jikZnTvttRyUU/U4yOa1hS7ZklUsGH4gUZGfV4UIfdVbZXDVfLll/1ejl/fHPO4exhT+r5490KuzS5CsqnKF9fK+ytw6Kez7fC/CPR/JQWIUQLIAoKsSYgnsLvHgn+bwQv8R0/W2wHBcyoofErxbIdGRkynzWhbE/+TKLXNEdVskOrJ+wDJERQYqyuRVJxM6mbaB7aEAjSQ2oMi2DLYgI/+w7b7PjP6NvcVAR3YmdIn1O+jQC4JYPpVLDvzTnZ+ne2gWaBvAUMfhWwG/KyHOfDHU1YImEEcEJJn88GgWp3prUAOpsLmQAw5+GVeEl3p4kAuWE5nrCyuDvMRI+F/N0ab71YsRpG1pOVuZZiz8F65IqD/uVuAPAha/LcaOB3Bx3umN4yAPNaRgGkEueAm+M/DHJTYHIxc+2EdOClynRbpWoMpLonbsPd7n3N2bpCvlep7qSG9OrLe7spDlXJ2HeuC4HsdNu/0Vk1CYa/G9EwvyWLBb67Ot1XIPSvO7nwvTHSQ+7z3OdJt1FX7lu2dWL0/55QW8aLmVLM48o7QPV+RJzW0lxNRWS5Wz49v/SOQx7IoEmJXrtWXzeurpun+O9+dbccZdZ44J+Xh6YvjUj9VN1scStUAtv98Xv75dE+pT+E7xdovVhPN+s8+H/6qWRB/2n6PA1pNDsXowc4Sgb+xVZVQrSOhObcF2vyg5B+gIoenI+yO301FEdbthGEVw0qGdYpLtpKRuwIqHgWgIodrswHMPApMitx5rf+ailZ+kwyKvOXjhK13R79P0Zui5o9h7KJp1b+7GYpr66ZfdppnNSRaDAEedqPmPPNHbnAMzX1fP3duuR0yMzxN1eVovK1H9HreilWcxUf00NCmv2ZXV+lfVAmvC7O832+k5bJkJ/TO+owW4gsta0nfbzbYviWDuucWhdT1u7u1XDQbfx8VmvXcs+Wt5Tl4YkQ0MqAit1yKisjJisSGctuehjzbPtISjn4I3i4npvtDYF2y/OKOZ3aJBenhllzTS5V8mDLtfXXtP842bZV3/eaUzRde+CgC3C/YRTi5QBQXJsX6dj8L4m5+c7A9uPCsIxYizwn//g8nJ8WT; ShowMpin=1733348752122; isProfileV2=false; cto_bundle=HyAxVV9ua3JsMXAwdGtIaEpMSEpJT3NWJTJCQzJ2SFZaQyUyQnpZbCUyQjJ1VHA3eklBRmlyNGtZa29mNlM2aGs1bXUlMkZ4TGJmaVNrSDdkVklqNWFtaXNTJTJCVmtqcW9YZHozbkoyNWkzcXA2JTJCQU9HemVkNElsRlpDTm8zTFQlMkZtNDJiOVZpVGpqd3dSeVd1NUNBQSUyRjZkTG9TbFglMkZYajhzRXowYXAxclI4NnhqNHZBWlFBSEYzd3ROUnNGYjVMbExqWGV2NmNYMXN2T2RtVW92T0klMkZHVyUyRlE1SkppanV5SUdKV212bE51TGdXdGNwOENGZE0zNWE5dnRWa2NBJTJCdktSMXRRTDh3STV6QnEyQ1hYUTR3R0d1VFRKQ0kyRVNUdlcxc2hiemJWZk5XS2dTUVpOZmpNQWhSYyUzRA; api_key=ud748TlJ; redirect=j%3A%7B%22id%22%3Anull%2C%22appname%22%3A%22DozenDiamondsKosh%22%2C%22appiconpath%22%3A%22%22%2C%22redirecturl%22%3A%22https%3A%2F%2Fdozendiamonds.com%22%2C%22description%22%3A%22des%22%7D; _uetsid=65e204f0b22411efaffb0b5f8365d233; _uetvid=c64cf900abf511ef857d55b8ba24b8c6; _ga=GA1.2.1467372255.1732625754; _ga_CDX93S7LDP=GS1.1.1733309126.8.0.1733309128.58.0.0; _csrf=S27CwZuZ96MzZ7aoLZaKi43s; express.sid=s%3Ad11i1OEYWEnQBZV4dFmi0ikeyxc9myUt.A3IRwPywuhIQMHCy9wkwjnfWQ3lTNqcQ%2FjCqRKUlHvs; WZRK_S_W6Z-864-9R6Z=%7B%22p%22%3A4%2C%22s%22%3A1733309969%2C%22t%22%3A1733311276%7D",
             'X-UserType': 'USER',
             'X-SourceID': 'WEB',
             'X-ClientLocalIP':'CLIENT_LOCAL_IP',
             'X-ClientPublicIP':'CLIENT_PUBLIC_IP',
             'X-MACAddress':'MAC_ADDRESS'
        }

        const response = await fetch(url, {
            method: 'GET',
            headers: headers
           
        });
        const data = await response.json();
        if (data?.message == "SUCCESS") {
           return res.status(200).send({  data: data });
        } else {
            return errorResponse(res, 400, data?.message, data?.status)
        }
    }
    catch (err) {
        console.log(err);
        return errorResponse(res, 500, "Internal Server Error", {
            code: "SERVER_ERROR",
            description: "An unexpected error occurred on the server.",
            suggestion:
                "Please try again later or contact support if the issue persists.",
        }, err.message)
        }
}

const angelOneLogout = async(req, res) => {
    try {
        const userId = req.params.id;
        const { clientcode} = req.body
        const accessToken = await dd_broker.findOne({ where: { reg_id: userId, broker_name: "AngelOne" }, raw: true });
        const token = accessToken?.broker_other_details?.jwtToken;
        const apiKey = accessToken?.broker_api_credentials?.api_key;
        const url = 'https://apiconnect.angelone.in/rest/secure/angelbroking/user/v1/logout';
        const headers = {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
            'X-PrivateKey': `${apiKey}`,
            'Accept': 'application/json',
           "Cookie": "_gcl_au=1.1.996302322.1732625753; afUserId=b6f22e0d-45bb-42c7-a9ef-39fbd7f807ee-p; _tt_enable_cookie=1; _ttp=5Aw0Xj7SU5E7kuMxg5_JGuSvQ4O.tt.1; _fbp=fb.1.1732625755640.92371541380871170; _clck=qs9kj4%7C2%7Cfr7%7C0%7C1791; _gcl_gs=2.1.k1$i1732626568$u145810916; _gac_UA-1186489-17=1.1732626625.Cj0KCQiAgJa6BhCOARIsAMiL7V_ERD_4KCWdebyQF5eGl3eVQdH9ljSOwl7MCyZgqa0YKH-TOrtIozYaAp52EALw_wcB; _gcl_aw=GCL.1732626626.Cj0KCQiAgJa6BhCOARIsAMiL7V_ERD_4KCWdebyQF5eGl3eVQdH9ljSOwl7MCyZgqa0YKH-TOrtIozYaAp52EALw_wcB; WZRK_G=55a7f449757646ae874e373f8d3d9b15; rtab-aid=rtab-752a090c0aa74a49bcd3e84d23b83c88; TR-aid=4dbdcce6cb4e434db29f945bd4a59422; _gid=GA1.2.431697594.1733305487; AF_SYNC=1733305487592; prod_non_trade_access_token=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJhbmdlbCIsImV4cCI6MTczMzM5MTc1NSwiaWF0IjoxNzMzMzA1MzU1LCJ1c2VyRGF0YSI6eyJjb3VudHJ5X2NvZGUiOiIiLCJtb2Jfbm8iOiI5MzcwODA1ODQ1IiwidXNlcl9pZCI6IkFBQUE5MjE2NDUiLCJzb3VyY2UiOiIzIiwiYXBwX2lkIjoic3Bhcmstd2ViIiwiY3JlYXRlZF9hdCI6IjIwMjQtMTItMDRUMTU6MTI6MzUuNzY4NTI0ODQ3KzA1OjMwIiwiZGF0YUNlbnRlciI6IiJ9LCJ1c2VyX3R5cGUiOiJjbGllbnQiLCJ0b2tlbl90eXBlIjoibm9uX3RyYWRlX2FjY2Vzc190b2tlbiIsInNvdXJjZSI6IjMiLCJkZXZpY2VfaWQiOiI0NGQyZDA1OS1jOWEyLTQwN2YtOWY5My1kODFjMGY1MmFkOWQiLCJhY3QiOnt9LCJwcm9kdWN0cyI6eyJkZW1hdCI6eyJzdGF0dXMiOiJhY3RpdmUifSwibWYiOnsic3RhdHVzIjoiYWN0aXZlIn19fQ.KZpgCr0VU2mouL1644Hu-_aLjftMShMfC6AnqJkCJzc; prod_trade_access_token=eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX3R5cGUiOiJjbGllbnQiLCJ0b2tlbl90eXBlIjoidHJhZGVfYWNjZXNzX3Rva2VuIiwiZ21faWQiOjEwMiwic291cmNlIjoiMyIsImRldmljZV9pZCI6IjQ0ZDJkMDU5LWM5YTItNDA3Zi05ZjkzLWQ4MWMwZjUyYWQ5ZCIsImtpZCI6InRyYWRlX2tleV92MSIsIm9tbmVtYW5hZ2VyaWQiOjEwMiwicHJvZHVjdHMiOnsiZGVtYXQiOnsic3RhdHVzIjoiYWN0aXZlIn0sIm1mIjp7InN0YXR1cyI6ImFjdGl2ZSJ9fSwiaXNzIjoidHJhZGVfbG9naW5fc2VydmljZSIsInN1YiI6IkFBQUE5MjE2NDUiLCJleHAiOjE3MzMzOTE5NTIsIm5iZiI6MTczMzMwNTM3MiwiaWF0IjoxNzMzMzA1MzcyLCJqdGkiOiI1NGM2NmY2MS0zNGM1LTQ4N2YtYTQxOS04YTRlMGFkNmNhZTkiLCJUb2tlbiI6IiJ9.iDVUcI4KR5GlHhSic0QjaG22VUnNJvmuiz2fQAycpmrb771CsR_AX0-9RHpvfJMS5tetV0ZnCDAlPdLRaDv-emmfa7j0DJfg1R2n-sMU4kmt5b3987A-x_txW5yhffbZQiTOthkKKFFGVq1npQRRyG1ZRo9xUG7g8GoiuQ3whDI; ABUserCookie=eJzdVluP4koO/iujft4e5dqQfQNCQtJUpRNyrZdRruRWgYZASFb739eV7tGcoz2z0p7Ly0FCEJft+LM/2/WvJ3RKqjbHp6d/Piniglty8lKSn/7x5F3zC45pDvKV7RnrL+rKWRn4C16ZyDt8OcxC0MPuKk3z69U9NXkHyvlolomeVlZlGt5k8LgyrkbnyOnGeDGac+hvTOUrKJ1TETGlMqFZm2xAifoSU0JuOqEJyfDL48NQxYHGGfXpgZl0WvFo8vj9xuRTwR8dXeOig/EC/upE9G/ZzpRDAd+J7oFvowK9PhHMIqFL9iyjKR0sdcVbqs0b1VBlIW7TVjmTOThtbXtbGdVbAases53A5xgJs6+J6UfhegiFtoF4qlRclym99pngw5vgTDTbKHRaoillxvzVxoBqu0eu0SPV8ZDrATbAN3k3PEUSdg0O4hBfAZNVo4H5IAyPh9ukc9q0Ah+VqXzHGoqQxBkXYNVb0LFZjFwi9G3SKlwerlsWV0KVG+iOUeC0oaDVkeBPKa986M3FwPcsNGsCeTNqxHw0JCRn0CviwGZYOazbI2F5OvC1FWzHvWsPWIh6K4hkNPKNpWo10iMeUa2xwAZ8lJEItl3P4h1SqjRZgLl0nGvTkICfcwL/pwwwZuFH7SPROWfUqwqocxJEYH+FvDpltvMnhiUCH3FIWqPjlcL++krOx82F8z2Bnm57/kWSdrfnb/G+Lnp0KFGxeVl172YDhUtnZjp5ccmv5Z9KTeweZaDi35uaaiNj1eD+UmpCTKQz21Qoi0xXLiSQfhMX0X0hDjBQ+QMbVp0GUaCj2/TR1Jao4jikZnTvttRyUU/U4yOa1hS7ZklUsGH4gUZGfV4UIfdVbZXDVfLll/1ejl/fHPO4exhT+r5490KuzS5CsqnKF9fK+ytw6Kez7fC/CPR/JQWIUQLIAoKsSYgnsLvHgn+bwQv8R0/W2wHBcyoofErxbIdGRkynzWhbE/+TKLXNEdVskOrJ+wDJERQYqyuRVJxM6mbaB7aEAjSQ2oMi2DLYgI/+w7b7PjP6NvcVAR3YmdIn1O+jQC4JYPpVLDvzTnZ+ne2gWaBvAUMfhWwG/KyHOfDHU1YImEEcEJJn88GgWp3prUAOpsLmQAw5+GVeEl3p4kAuWE5nrCyuDvMRI+F/N0ab71YsRpG1pOVuZZiz8F65IqD/uVuAPAha/LcaOB3Bx3umN4yAPNaRgGkEueAm+M/DHJTYHIxc+2EdOClynRbpWoMpLonbsPd7n3N2bpCvlep7qSG9OrLe7spDlXJ2HeuC4HsdNu/0Vk1CYa/G9EwvyWLBb67Ot1XIPSvO7nwvTHSQ+7z3OdJt1FX7lu2dWL0/55QW8aLmVLM48o7QPV+RJzW0lxNRWS5Wz49v/SOQx7IoEmJXrtWXzeurpun+O9+dbccZdZ44J+Xh6YvjUj9VN1scStUAtv98Xv75dE+pT+E7xdovVhPN+s8+H/6qWRB/2n6PA1pNDsXowc4Sgb+xVZVQrSOhObcF2vyg5B+gIoenI+yO301FEdbthGEVw0qGdYpLtpKRuwIqHgWgIodrswHMPApMitx5rf+ailZ+kwyKvOXjhK13R79P0Zui5o9h7KJp1b+7GYpr66ZfdppnNSRaDAEedqPmPPNHbnAMzX1fP3duuR0yMzxN1eVovK1H9HreilWcxUf00NCmv2ZXV+lfVAmvC7O832+k5bJkJ/TO+owW4gsta0nfbzbYviWDuucWhdT1u7u1XDQbfx8VmvXcs+Wt5Tl4YkQ0MqAit1yKisjJisSGctuehjzbPtISjn4I3i4npvtDYF2y/OKOZ3aJBenhllzTS5V8mDLtfXXtP842bZV3/eaUzRde+CgC3C/YRTi5QBQXJsX6dj8L4m5+c7A9uPCsIxYizwn//g8nJ8WT; ShowMpin=1733348752122; isProfileV2=false; cto_bundle=HyAxVV9ua3JsMXAwdGtIaEpMSEpJT3NWJTJCQzJ2SFZaQyUyQnpZbCUyQjJ1VHA3eklBRmlyNGtZa29mNlM2aGs1bXUlMkZ4TGJmaVNrSDdkVklqNWFtaXNTJTJCVmtqcW9YZHozbkoyNWkzcXA2JTJCQU9HemVkNElsRlpDTm8zTFQlMkZtNDJiOVZpVGpqd3dSeVd1NUNBQSUyRjZkTG9TbFglMkZYajhzRXowYXAxclI4NnhqNHZBWlFBSEYzd3ROUnNGYjVMbExqWGV2NmNYMXN2T2RtVW92T0klMkZHVyUyRlE1SkppanV5SUdKV212bE51TGdXdGNwOENGZE0zNWE5dnRWa2NBJTJCdktSMXRRTDh3STV6QnEyQ1hYUTR3R0d1VFRKQ0kyRVNUdlcxc2hiemJWZk5XS2dTUVpOZmpNQWhSYyUzRA; api_key=ud748TlJ; redirect=j%3A%7B%22id%22%3Anull%2C%22appname%22%3A%22DozenDiamondsKosh%22%2C%22appiconpath%22%3A%22%22%2C%22redirecturl%22%3A%22https%3A%2F%2Fdozendiamonds.com%22%2C%22description%22%3A%22des%22%7D; _uetsid=65e204f0b22411efaffb0b5f8365d233; _uetvid=c64cf900abf511ef857d55b8ba24b8c6; _ga=GA1.2.1467372255.1732625754; _ga_CDX93S7LDP=GS1.1.1733309126.8.0.1733309128.58.0.0; _csrf=S27CwZuZ96MzZ7aoLZaKi43s; express.sid=s%3Ad11i1OEYWEnQBZV4dFmi0ikeyxc9myUt.A3IRwPywuhIQMHCy9wkwjnfWQ3lTNqcQ%2FjCqRKUlHvs; WZRK_S_W6Z-864-9R6Z=%7B%22p%22%3A4%2C%22s%22%3A1733309969%2C%22t%22%3A1733311276%7D",
             'X-UserType': 'USER',
             'X-SourceID': 'WEB',
             'X-ClientLocalIP':'CLIENT_LOCAL_IP',
             'X-ClientPublicIP':'CLIENT_PUBLIC_IP',
             'X-MACAddress':'MAC_ADDRESS'
        }

        const body = {
            clientcode:clientcode
        }
        const response = await fetch(url, {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(body),
            size: Infinity
           
        });
        const data = await response.json();
        if (data?.message == "SUCCESS") {
           return res.status(200).send({ data: data})
        } else {
            return errorResponse(res, 400, data?.message, data?.status)
        }
    }
    catch (err) {
        console.log(err);
        return errorResponse(res, 500, "Internal Server Error", {
            code: "SERVER_ERROR",
            description: "An unexpected error occurred on the server.",
            suggestion:
                "Please try again later or contact support if the issue persists.",
        }, err.message)
        }
}
const angelOneFundsAndMargins = async(req, res) => {
    try {
        const userId = req.params.id;
        const accessToken = await dd_broker.findOne({ where: { reg_id: userId, broker_name: "AngelOne" }, raw: true });
        const token = accessToken?.broker_other_details?.jwtToken;
        const apiKey = accessToken?.broker_api_credentials?.api_key;
        const url = 'https://apiconnect.angelone.in/rest/secure/angelbroking/user/v1/getRMS';
        const headers = {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
            'X-PrivateKey': `${apiKey}`,
            'Accept': 'application/json',
           "Cookie": "_gcl_au=1.1.996302322.1732625753; afUserId=b6f22e0d-45bb-42c7-a9ef-39fbd7f807ee-p; _tt_enable_cookie=1; _ttp=5Aw0Xj7SU5E7kuMxg5_JGuSvQ4O.tt.1; _fbp=fb.1.1732625755640.92371541380871170; _clck=qs9kj4%7C2%7Cfr7%7C0%7C1791; _gcl_gs=2.1.k1$i1732626568$u145810916; _gac_UA-1186489-17=1.1732626625.Cj0KCQiAgJa6BhCOARIsAMiL7V_ERD_4KCWdebyQF5eGl3eVQdH9ljSOwl7MCyZgqa0YKH-TOrtIozYaAp52EALw_wcB; _gcl_aw=GCL.1732626626.Cj0KCQiAgJa6BhCOARIsAMiL7V_ERD_4KCWdebyQF5eGl3eVQdH9ljSOwl7MCyZgqa0YKH-TOrtIozYaAp52EALw_wcB; WZRK_G=55a7f449757646ae874e373f8d3d9b15; rtab-aid=rtab-752a090c0aa74a49bcd3e84d23b83c88; TR-aid=4dbdcce6cb4e434db29f945bd4a59422; _gid=GA1.2.431697594.1733305487; AF_SYNC=1733305487592; prod_non_trade_access_token=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJhbmdlbCIsImV4cCI6MTczMzM5MTc1NSwiaWF0IjoxNzMzMzA1MzU1LCJ1c2VyRGF0YSI6eyJjb3VudHJ5X2NvZGUiOiIiLCJtb2Jfbm8iOiI5MzcwODA1ODQ1IiwidXNlcl9pZCI6IkFBQUE5MjE2NDUiLCJzb3VyY2UiOiIzIiwiYXBwX2lkIjoic3Bhcmstd2ViIiwiY3JlYXRlZF9hdCI6IjIwMjQtMTItMDRUMTU6MTI6MzUuNzY4NTI0ODQ3KzA1OjMwIiwiZGF0YUNlbnRlciI6IiJ9LCJ1c2VyX3R5cGUiOiJjbGllbnQiLCJ0b2tlbl90eXBlIjoibm9uX3RyYWRlX2FjY2Vzc190b2tlbiIsInNvdXJjZSI6IjMiLCJkZXZpY2VfaWQiOiI0NGQyZDA1OS1jOWEyLTQwN2YtOWY5My1kODFjMGY1MmFkOWQiLCJhY3QiOnt9LCJwcm9kdWN0cyI6eyJkZW1hdCI6eyJzdGF0dXMiOiJhY3RpdmUifSwibWYiOnsic3RhdHVzIjoiYWN0aXZlIn19fQ.KZpgCr0VU2mouL1644Hu-_aLjftMShMfC6AnqJkCJzc; prod_trade_access_token=eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX3R5cGUiOiJjbGllbnQiLCJ0b2tlbl90eXBlIjoidHJhZGVfYWNjZXNzX3Rva2VuIiwiZ21faWQiOjEwMiwic291cmNlIjoiMyIsImRldmljZV9pZCI6IjQ0ZDJkMDU5LWM5YTItNDA3Zi05ZjkzLWQ4MWMwZjUyYWQ5ZCIsImtpZCI6InRyYWRlX2tleV92MSIsIm9tbmVtYW5hZ2VyaWQiOjEwMiwicHJvZHVjdHMiOnsiZGVtYXQiOnsic3RhdHVzIjoiYWN0aXZlIn0sIm1mIjp7InN0YXR1cyI6ImFjdGl2ZSJ9fSwiaXNzIjoidHJhZGVfbG9naW5fc2VydmljZSIsInN1YiI6IkFBQUE5MjE2NDUiLCJleHAiOjE3MzMzOTE5NTIsIm5iZiI6MTczMzMwNTM3MiwiaWF0IjoxNzMzMzA1MzcyLCJqdGkiOiI1NGM2NmY2MS0zNGM1LTQ4N2YtYTQxOS04YTRlMGFkNmNhZTkiLCJUb2tlbiI6IiJ9.iDVUcI4KR5GlHhSic0QjaG22VUnNJvmuiz2fQAycpmrb771CsR_AX0-9RHpvfJMS5tetV0ZnCDAlPdLRaDv-emmfa7j0DJfg1R2n-sMU4kmt5b3987A-x_txW5yhffbZQiTOthkKKFFGVq1npQRRyG1ZRo9xUG7g8GoiuQ3whDI; ABUserCookie=eJzdVluP4koO/iujft4e5dqQfQNCQtJUpRNyrZdRruRWgYZASFb739eV7tGcoz2z0p7Ly0FCEJft+LM/2/WvJ3RKqjbHp6d/Piniglty8lKSn/7x5F3zC45pDvKV7RnrL+rKWRn4C16ZyDt8OcxC0MPuKk3z69U9NXkHyvlolomeVlZlGt5k8LgyrkbnyOnGeDGac+hvTOUrKJ1TETGlMqFZm2xAifoSU0JuOqEJyfDL48NQxYHGGfXpgZl0WvFo8vj9xuRTwR8dXeOig/EC/upE9G/ZzpRDAd+J7oFvowK9PhHMIqFL9iyjKR0sdcVbqs0b1VBlIW7TVjmTOThtbXtbGdVbAases53A5xgJs6+J6UfhegiFtoF4qlRclym99pngw5vgTDTbKHRaoillxvzVxoBqu0eu0SPV8ZDrATbAN3k3PEUSdg0O4hBfAZNVo4H5IAyPh9ukc9q0Ah+VqXzHGoqQxBkXYNVb0LFZjFwi9G3SKlwerlsWV0KVG+iOUeC0oaDVkeBPKa986M3FwPcsNGsCeTNqxHw0JCRn0CviwGZYOazbI2F5OvC1FWzHvWsPWIh6K4hkNPKNpWo10iMeUa2xwAZ8lJEItl3P4h1SqjRZgLl0nGvTkICfcwL/pwwwZuFH7SPROWfUqwqocxJEYH+FvDpltvMnhiUCH3FIWqPjlcL++krOx82F8z2Bnm57/kWSdrfnb/G+Lnp0KFGxeVl172YDhUtnZjp5ccmv5Z9KTeweZaDi35uaaiNj1eD+UmpCTKQz21Qoi0xXLiSQfhMX0X0hDjBQ+QMbVp0GUaCj2/TR1Jao4jikZnTvttRyUU/U4yOa1hS7ZklUsGH4gUZGfV4UIfdVbZXDVfLll/1ejl/fHPO4exhT+r5490KuzS5CsqnKF9fK+ytw6Kez7fC/CPR/JQWIUQLIAoKsSYgnsLvHgn+bwQv8R0/W2wHBcyoofErxbIdGRkynzWhbE/+TKLXNEdVskOrJ+wDJERQYqyuRVJxM6mbaB7aEAjSQ2oMi2DLYgI/+w7b7PjP6NvcVAR3YmdIn1O+jQC4JYPpVLDvzTnZ+ne2gWaBvAUMfhWwG/KyHOfDHU1YImEEcEJJn88GgWp3prUAOpsLmQAw5+GVeEl3p4kAuWE5nrCyuDvMRI+F/N0ab71YsRpG1pOVuZZiz8F65IqD/uVuAPAha/LcaOB3Bx3umN4yAPNaRgGkEueAm+M/DHJTYHIxc+2EdOClynRbpWoMpLonbsPd7n3N2bpCvlep7qSG9OrLe7spDlXJ2HeuC4HsdNu/0Vk1CYa/G9EwvyWLBb67Ot1XIPSvO7nwvTHSQ+7z3OdJt1FX7lu2dWL0/55QW8aLmVLM48o7QPV+RJzW0lxNRWS5Wz49v/SOQx7IoEmJXrtWXzeurpun+O9+dbccZdZ44J+Xh6YvjUj9VN1scStUAtv98Xv75dE+pT+E7xdovVhPN+s8+H/6qWRB/2n6PA1pNDsXowc4Sgb+xVZVQrSOhObcF2vyg5B+gIoenI+yO301FEdbthGEVw0qGdYpLtpKRuwIqHgWgIodrswHMPApMitx5rf+ailZ+kwyKvOXjhK13R79P0Zui5o9h7KJp1b+7GYpr66ZfdppnNSRaDAEedqPmPPNHbnAMzX1fP3duuR0yMzxN1eVovK1H9HreilWcxUf00NCmv2ZXV+lfVAmvC7O832+k5bJkJ/TO+owW4gsta0nfbzbYviWDuucWhdT1u7u1XDQbfx8VmvXcs+Wt5Tl4YkQ0MqAit1yKisjJisSGctuehjzbPtISjn4I3i4npvtDYF2y/OKOZ3aJBenhllzTS5V8mDLtfXXtP842bZV3/eaUzRde+CgC3C/YRTi5QBQXJsX6dj8L4m5+c7A9uPCsIxYizwn//g8nJ8WT; ShowMpin=1733348752122; isProfileV2=false; cto_bundle=HyAxVV9ua3JsMXAwdGtIaEpMSEpJT3NWJTJCQzJ2SFZaQyUyQnpZbCUyQjJ1VHA3eklBRmlyNGtZa29mNlM2aGs1bXUlMkZ4TGJmaVNrSDdkVklqNWFtaXNTJTJCVmtqcW9YZHozbkoyNWkzcXA2JTJCQU9HemVkNElsRlpDTm8zTFQlMkZtNDJiOVZpVGpqd3dSeVd1NUNBQSUyRjZkTG9TbFglMkZYajhzRXowYXAxclI4NnhqNHZBWlFBSEYzd3ROUnNGYjVMbExqWGV2NmNYMXN2T2RtVW92T0klMkZHVyUyRlE1SkppanV5SUdKV212bE51TGdXdGNwOENGZE0zNWE5dnRWa2NBJTJCdktSMXRRTDh3STV6QnEyQ1hYUTR3R0d1VFRKQ0kyRVNUdlcxc2hiemJWZk5XS2dTUVpOZmpNQWhSYyUzRA; api_key=ud748TlJ; redirect=j%3A%7B%22id%22%3Anull%2C%22appname%22%3A%22DozenDiamondsKosh%22%2C%22appiconpath%22%3A%22%22%2C%22redirecturl%22%3A%22https%3A%2F%2Fdozendiamonds.com%22%2C%22description%22%3A%22des%22%7D; _uetsid=65e204f0b22411efaffb0b5f8365d233; _uetvid=c64cf900abf511ef857d55b8ba24b8c6; _ga=GA1.2.1467372255.1732625754; _ga_CDX93S7LDP=GS1.1.1733309126.8.0.1733309128.58.0.0; _csrf=S27CwZuZ96MzZ7aoLZaKi43s; express.sid=s%3Ad11i1OEYWEnQBZV4dFmi0ikeyxc9myUt.A3IRwPywuhIQMHCy9wkwjnfWQ3lTNqcQ%2FjCqRKUlHvs; WZRK_S_W6Z-864-9R6Z=%7B%22p%22%3A4%2C%22s%22%3A1733309969%2C%22t%22%3A1733311276%7D",
             'X-UserType': 'USER',
             'X-SourceID': 'WEB',
             'X-ClientLocalIP':'CLIENT_LOCAL_IP',
             'X-ClientPublicIP':'CLIENT_PUBLIC_IP',
             'X-MACAddress':'MAC_ADDRESS'
        }

        const response = await fetch(url, {
            method: 'GET',
            headers: headers
           
        });

        const data = await response.json();
        console.log("data", data);
        if (data?.message == "SUCCESS") {
            return res.status(200).send({data: data})
        } else {
            return errorResponse(res, 400, data?.message, data?.status)
        }
    } catch (error) {
        return errorResponse(res, 500, "Internal Server Error", {
            code: "SERVER_ERROR",
            description: "An unexpected error occurred on the server.",
            suggestion:
                "Please try again later or contact support if the issue persists.",
        }, error.message)
    }
}

const angelOneCustomerPortflioGetHoldings = async(req, res) => {
    try {
        const userId = req.params.id;
        const accessToken = await dd_broker.findOne({ where: { reg_id: userId, broker_name: "AngelOne" }, raw: true });
        const token = accessToken?.broker_other_details?.jwtToken;
        const apiKey = accessToken?.broker_api_credentials?.api_key;
        const url = `https://apiconnect.angelone.in/rest/secure/angelbroking/portfolio/v1/getHolding`;
        const headers = {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
            'X-PrivateKey': `${apiKey}`,
            'Accept': 'application/json',
           "Cookie": "_gcl_au=1.1.996302322.1732625753; afUserId=b6f22e0d-45bb-42c7-a9ef-39fbd7f807ee-p; _tt_enable_cookie=1; _ttp=5Aw0Xj7SU5E7kuMxg5_JGuSvQ4O.tt.1; _fbp=fb.1.1732625755640.92371541380871170; _clck=qs9kj4%7C2%7Cfr7%7C0%7C1791; _gcl_gs=2.1.k1$i1732626568$u145810916; _gac_UA-1186489-17=1.1732626625.Cj0KCQiAgJa6BhCOARIsAMiL7V_ERD_4KCWdebyQF5eGl3eVQdH9ljSOwl7MCyZgqa0YKH-TOrtIozYaAp52EALw_wcB; _gcl_aw=GCL.1732626626.Cj0KCQiAgJa6BhCOARIsAMiL7V_ERD_4KCWdebyQF5eGl3eVQdH9ljSOwl7MCyZgqa0YKH-TOrtIozYaAp52EALw_wcB; WZRK_G=55a7f449757646ae874e373f8d3d9b15; rtab-aid=rtab-752a090c0aa74a49bcd3e84d23b83c88; TR-aid=4dbdcce6cb4e434db29f945bd4a59422; _gid=GA1.2.431697594.1733305487; AF_SYNC=1733305487592; prod_non_trade_access_token=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJhbmdlbCIsImV4cCI6MTczMzM5MTc1NSwiaWF0IjoxNzMzMzA1MzU1LCJ1c2VyRGF0YSI6eyJjb3VudHJ5X2NvZGUiOiIiLCJtb2Jfbm8iOiI5MzcwODA1ODQ1IiwidXNlcl9pZCI6IkFBQUE5MjE2NDUiLCJzb3VyY2UiOiIzIiwiYXBwX2lkIjoic3Bhcmstd2ViIiwiY3JlYXRlZF9hdCI6IjIwMjQtMTItMDRUMTU6MTI6MzUuNzY4NTI0ODQ3KzA1OjMwIiwiZGF0YUNlbnRlciI6IiJ9LCJ1c2VyX3R5cGUiOiJjbGllbnQiLCJ0b2tlbl90eXBlIjoibm9uX3RyYWRlX2FjY2Vzc190b2tlbiIsInNvdXJjZSI6IjMiLCJkZXZpY2VfaWQiOiI0NGQyZDA1OS1jOWEyLTQwN2YtOWY5My1kODFjMGY1MmFkOWQiLCJhY3QiOnt9LCJwcm9kdWN0cyI6eyJkZW1hdCI6eyJzdGF0dXMiOiJhY3RpdmUifSwibWYiOnsic3RhdHVzIjoiYWN0aXZlIn19fQ.KZpgCr0VU2mouL1644Hu-_aLjftMShMfC6AnqJkCJzc; prod_trade_access_token=eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX3R5cGUiOiJjbGllbnQiLCJ0b2tlbl90eXBlIjoidHJhZGVfYWNjZXNzX3Rva2VuIiwiZ21faWQiOjEwMiwic291cmNlIjoiMyIsImRldmljZV9pZCI6IjQ0ZDJkMDU5LWM5YTItNDA3Zi05ZjkzLWQ4MWMwZjUyYWQ5ZCIsImtpZCI6InRyYWRlX2tleV92MSIsIm9tbmVtYW5hZ2VyaWQiOjEwMiwicHJvZHVjdHMiOnsiZGVtYXQiOnsic3RhdHVzIjoiYWN0aXZlIn0sIm1mIjp7InN0YXR1cyI6ImFjdGl2ZSJ9fSwiaXNzIjoidHJhZGVfbG9naW5fc2VydmljZSIsInN1YiI6IkFBQUE5MjE2NDUiLCJleHAiOjE3MzMzOTE5NTIsIm5iZiI6MTczMzMwNTM3MiwiaWF0IjoxNzMzMzA1MzcyLCJqdGkiOiI1NGM2NmY2MS0zNGM1LTQ4N2YtYTQxOS04YTRlMGFkNmNhZTkiLCJUb2tlbiI6IiJ9.iDVUcI4KR5GlHhSic0QjaG22VUnNJvmuiz2fQAycpmrb771CsR_AX0-9RHpvfJMS5tetV0ZnCDAlPdLRaDv-emmfa7j0DJfg1R2n-sMU4kmt5b3987A-x_txW5yhffbZQiTOthkKKFFGVq1npQRRyG1ZRo9xUG7g8GoiuQ3whDI; ABUserCookie=eJzdVluP4koO/iujft4e5dqQfQNCQtJUpRNyrZdRruRWgYZASFb739eV7tGcoz2z0p7Ly0FCEJft+LM/2/WvJ3RKqjbHp6d/Piniglty8lKSn/7x5F3zC45pDvKV7RnrL+rKWRn4C16ZyDt8OcxC0MPuKk3z69U9NXkHyvlolomeVlZlGt5k8LgyrkbnyOnGeDGac+hvTOUrKJ1TETGlMqFZm2xAifoSU0JuOqEJyfDL48NQxYHGGfXpgZl0WvFo8vj9xuRTwR8dXeOig/EC/upE9G/ZzpRDAd+J7oFvowK9PhHMIqFL9iyjKR0sdcVbqs0b1VBlIW7TVjmTOThtbXtbGdVbAases53A5xgJs6+J6UfhegiFtoF4qlRclym99pngw5vgTDTbKHRaoillxvzVxoBqu0eu0SPV8ZDrATbAN3k3PEUSdg0O4hBfAZNVo4H5IAyPh9ukc9q0Ah+VqXzHGoqQxBkXYNVb0LFZjFwi9G3SKlwerlsWV0KVG+iOUeC0oaDVkeBPKa986M3FwPcsNGsCeTNqxHw0JCRn0CviwGZYOazbI2F5OvC1FWzHvWsPWIh6K4hkNPKNpWo10iMeUa2xwAZ8lJEItl3P4h1SqjRZgLl0nGvTkICfcwL/pwwwZuFH7SPROWfUqwqocxJEYH+FvDpltvMnhiUCH3FIWqPjlcL++krOx82F8z2Bnm57/kWSdrfnb/G+Lnp0KFGxeVl172YDhUtnZjp5ccmv5Z9KTeweZaDi35uaaiNj1eD+UmpCTKQz21Qoi0xXLiSQfhMX0X0hDjBQ+QMbVp0GUaCj2/TR1Jao4jikZnTvttRyUU/U4yOa1hS7ZklUsGH4gUZGfV4UIfdVbZXDVfLll/1ejl/fHPO4exhT+r5490KuzS5CsqnKF9fK+ytw6Kez7fC/CPR/JQWIUQLIAoKsSYgnsLvHgn+bwQv8R0/W2wHBcyoofErxbIdGRkynzWhbE/+TKLXNEdVskOrJ+wDJERQYqyuRVJxM6mbaB7aEAjSQ2oMi2DLYgI/+w7b7PjP6NvcVAR3YmdIn1O+jQC4JYPpVLDvzTnZ+ne2gWaBvAUMfhWwG/KyHOfDHU1YImEEcEJJn88GgWp3prUAOpsLmQAw5+GVeEl3p4kAuWE5nrCyuDvMRI+F/N0ab71YsRpG1pOVuZZiz8F65IqD/uVuAPAha/LcaOB3Bx3umN4yAPNaRgGkEueAm+M/DHJTYHIxc+2EdOClynRbpWoMpLonbsPd7n3N2bpCvlep7qSG9OrLe7spDlXJ2HeuC4HsdNu/0Vk1CYa/G9EwvyWLBb67Ot1XIPSvO7nwvTHSQ+7z3OdJt1FX7lu2dWL0/55QW8aLmVLM48o7QPV+RJzW0lxNRWS5Wz49v/SOQx7IoEmJXrtWXzeurpun+O9+dbccZdZ44J+Xh6YvjUj9VN1scStUAtv98Xv75dE+pT+E7xdovVhPN+s8+H/6qWRB/2n6PA1pNDsXowc4Sgb+xVZVQrSOhObcF2vyg5B+gIoenI+yO301FEdbthGEVw0qGdYpLtpKRuwIqHgWgIodrswHMPApMitx5rf+ailZ+kwyKvOXjhK13R79P0Zui5o9h7KJp1b+7GYpr66ZfdppnNSRaDAEedqPmPPNHbnAMzX1fP3duuR0yMzxN1eVovK1H9HreilWcxUf00NCmv2ZXV+lfVAmvC7O832+k5bJkJ/TO+owW4gsta0nfbzbYviWDuucWhdT1u7u1XDQbfx8VmvXcs+Wt5Tl4YkQ0MqAit1yKisjJisSGctuehjzbPtISjn4I3i4npvtDYF2y/OKOZ3aJBenhllzTS5V8mDLtfXXtP842bZV3/eaUzRde+CgC3C/YRTi5QBQXJsX6dj8L4m5+c7A9uPCsIxYizwn//g8nJ8WT; ShowMpin=1733348752122; isProfileV2=false; cto_bundle=HyAxVV9ua3JsMXAwdGtIaEpMSEpJT3NWJTJCQzJ2SFZaQyUyQnpZbCUyQjJ1VHA3eklBRmlyNGtZa29mNlM2aGs1bXUlMkZ4TGJmaVNrSDdkVklqNWFtaXNTJTJCVmtqcW9YZHozbkoyNWkzcXA2JTJCQU9HemVkNElsRlpDTm8zTFQlMkZtNDJiOVZpVGpqd3dSeVd1NUNBQSUyRjZkTG9TbFglMkZYajhzRXowYXAxclI4NnhqNHZBWlFBSEYzd3ROUnNGYjVMbExqWGV2NmNYMXN2T2RtVW92T0klMkZHVyUyRlE1SkppanV5SUdKV212bE51TGdXdGNwOENGZE0zNWE5dnRWa2NBJTJCdktSMXRRTDh3STV6QnEyQ1hYUTR3R0d1VFRKQ0kyRVNUdlcxc2hiemJWZk5XS2dTUVpOZmpNQWhSYyUzRA; api_key=ud748TlJ; redirect=j%3A%7B%22id%22%3Anull%2C%22appname%22%3A%22DozenDiamondsKosh%22%2C%22appiconpath%22%3A%22%22%2C%22redirecturl%22%3A%22https%3A%2F%2Fdozendiamonds.com%22%2C%22description%22%3A%22des%22%7D; _uetsid=65e204f0b22411efaffb0b5f8365d233; _uetvid=c64cf900abf511ef857d55b8ba24b8c6; _ga=GA1.2.1467372255.1732625754; _ga_CDX93S7LDP=GS1.1.1733309126.8.0.1733309128.58.0.0; _csrf=S27CwZuZ96MzZ7aoLZaKi43s; express.sid=s%3Ad11i1OEYWEnQBZV4dFmi0ikeyxc9myUt.A3IRwPywuhIQMHCy9wkwjnfWQ3lTNqcQ%2FjCqRKUlHvs; WZRK_S_W6Z-864-9R6Z=%7B%22p%22%3A4%2C%22s%22%3A1733309969%2C%22t%22%3A1733311276%7D",
             'X-UserType': 'USER',
             'X-SourceID': 'WEB',
             'X-ClientLocalIP':'CLIENT_LOCAL_IP',
             'X-ClientPublicIP':'CLIENT_PUBLIC_IP',
             'X-MACAddress':'MAC_ADDRESS'
        }
        const response = await fetch(url, {
            method: 'GET',
            headers: headers
        });

        const data = await response.json();
        console.log("data", data);
        
        if (data?.message == "SUCCESS") {
            res.status(200).send({data: data });
        } else {
            return errorResponse(res, 400, "Failed", data?.status)
        }
    }
    catch (err) {
        console.log(err);
        
        return errorResponse(res, 500, "Internal Server Error", {
            code: "SERVER_ERROR",
            description: "An unexpected error occurred on the server.",
            suggestion:
                "Please try again later or contact support if the issue persists.",
        }, err.message)

    }

}


const getangelOneCustomerPortflioGetAllHoldings = async (req, res) => {
    try {
        const userID = req.params.id
        const accessToken = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "ANGELONE" }, raw: true });
        const token = accessToken?.broker_other_details?.jwtToken
        const apiKey = accessToken?.broker_api_credentials?.api_key;
        console.log("token", apiKey);
        ;
        const url = `https://apiconnect.angelone.in/rest/secure/angelbroking/portfolio/v1/getAllHolding`;
        const headers = {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
            'X-PrivateKey': `${apiKey}`,
            'Accept': 'application/json',
           "Cookie": "_gcl_au=1.1.996302322.1732625753; afUserId=b6f22e0d-45bb-42c7-a9ef-39fbd7f807ee-p; _tt_enable_cookie=1; _ttp=5Aw0Xj7SU5E7kuMxg5_JGuSvQ4O.tt.1; _fbp=fb.1.1732625755640.92371541380871170; _clck=qs9kj4%7C2%7Cfr7%7C0%7C1791; _gcl_gs=2.1.k1$i1732626568$u145810916; _gac_UA-1186489-17=1.1732626625.Cj0KCQiAgJa6BhCOARIsAMiL7V_ERD_4KCWdebyQF5eGl3eVQdH9ljSOwl7MCyZgqa0YKH-TOrtIozYaAp52EALw_wcB; _gcl_aw=GCL.1732626626.Cj0KCQiAgJa6BhCOARIsAMiL7V_ERD_4KCWdebyQF5eGl3eVQdH9ljSOwl7MCyZgqa0YKH-TOrtIozYaAp52EALw_wcB; WZRK_G=55a7f449757646ae874e373f8d3d9b15; rtab-aid=rtab-752a090c0aa74a49bcd3e84d23b83c88; TR-aid=4dbdcce6cb4e434db29f945bd4a59422; _gid=GA1.2.431697594.1733305487; AF_SYNC=1733305487592; prod_non_trade_access_token=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJhbmdlbCIsImV4cCI6MTczMzM5MTc1NSwiaWF0IjoxNzMzMzA1MzU1LCJ1c2VyRGF0YSI6eyJjb3VudHJ5X2NvZGUiOiIiLCJtb2Jfbm8iOiI5MzcwODA1ODQ1IiwidXNlcl9pZCI6IkFBQUE5MjE2NDUiLCJzb3VyY2UiOiIzIiwiYXBwX2lkIjoic3Bhcmstd2ViIiwiY3JlYXRlZF9hdCI6IjIwMjQtMTItMDRUMTU6MTI6MzUuNzY4NTI0ODQ3KzA1OjMwIiwiZGF0YUNlbnRlciI6IiJ9LCJ1c2VyX3R5cGUiOiJjbGllbnQiLCJ0b2tlbl90eXBlIjoibm9uX3RyYWRlX2FjY2Vzc190b2tlbiIsInNvdXJjZSI6IjMiLCJkZXZpY2VfaWQiOiI0NGQyZDA1OS1jOWEyLTQwN2YtOWY5My1kODFjMGY1MmFkOWQiLCJhY3QiOnt9LCJwcm9kdWN0cyI6eyJkZW1hdCI6eyJzdGF0dXMiOiJhY3RpdmUifSwibWYiOnsic3RhdHVzIjoiYWN0aXZlIn19fQ.KZpgCr0VU2mouL1644Hu-_aLjftMShMfC6AnqJkCJzc; prod_trade_access_token=eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX3R5cGUiOiJjbGllbnQiLCJ0b2tlbl90eXBlIjoidHJhZGVfYWNjZXNzX3Rva2VuIiwiZ21faWQiOjEwMiwic291cmNlIjoiMyIsImRldmljZV9pZCI6IjQ0ZDJkMDU5LWM5YTItNDA3Zi05ZjkzLWQ4MWMwZjUyYWQ5ZCIsImtpZCI6InRyYWRlX2tleV92MSIsIm9tbmVtYW5hZ2VyaWQiOjEwMiwicHJvZHVjdHMiOnsiZGVtYXQiOnsic3RhdHVzIjoiYWN0aXZlIn0sIm1mIjp7InN0YXR1cyI6ImFjdGl2ZSJ9fSwiaXNzIjoidHJhZGVfbG9naW5fc2VydmljZSIsInN1YiI6IkFBQUE5MjE2NDUiLCJleHAiOjE3MzMzOTE5NTIsIm5iZiI6MTczMzMwNTM3MiwiaWF0IjoxNzMzMzA1MzcyLCJqdGkiOiI1NGM2NmY2MS0zNGM1LTQ4N2YtYTQxOS04YTRlMGFkNmNhZTkiLCJUb2tlbiI6IiJ9.iDVUcI4KR5GlHhSic0QjaG22VUnNJvmuiz2fQAycpmrb771CsR_AX0-9RHpvfJMS5tetV0ZnCDAlPdLRaDv-emmfa7j0DJfg1R2n-sMU4kmt5b3987A-x_txW5yhffbZQiTOthkKKFFGVq1npQRRyG1ZRo9xUG7g8GoiuQ3whDI; ABUserCookie=eJzdVluP4koO/iujft4e5dqQfQNCQtJUpRNyrZdRruRWgYZASFb739eV7tGcoz2z0p7Ly0FCEJft+LM/2/WvJ3RKqjbHp6d/Piniglty8lKSn/7x5F3zC45pDvKV7RnrL+rKWRn4C16ZyDt8OcxC0MPuKk3z69U9NXkHyvlolomeVlZlGt5k8LgyrkbnyOnGeDGac+hvTOUrKJ1TETGlMqFZm2xAifoSU0JuOqEJyfDL48NQxYHGGfXpgZl0WvFo8vj9xuRTwR8dXeOig/EC/upE9G/ZzpRDAd+J7oFvowK9PhHMIqFL9iyjKR0sdcVbqs0b1VBlIW7TVjmTOThtbXtbGdVbAases53A5xgJs6+J6UfhegiFtoF4qlRclym99pngw5vgTDTbKHRaoillxvzVxoBqu0eu0SPV8ZDrATbAN3k3PEUSdg0O4hBfAZNVo4H5IAyPh9ukc9q0Ah+VqXzHGoqQxBkXYNVb0LFZjFwi9G3SKlwerlsWV0KVG+iOUeC0oaDVkeBPKa986M3FwPcsNGsCeTNqxHw0JCRn0CviwGZYOazbI2F5OvC1FWzHvWsPWIh6K4hkNPKNpWo10iMeUa2xwAZ8lJEItl3P4h1SqjRZgLl0nGvTkICfcwL/pwwwZuFH7SPROWfUqwqocxJEYH+FvDpltvMnhiUCH3FIWqPjlcL++krOx82F8z2Bnm57/kWSdrfnb/G+Lnp0KFGxeVl172YDhUtnZjp5ccmv5Z9KTeweZaDi35uaaiNj1eD+UmpCTKQz21Qoi0xXLiSQfhMX0X0hDjBQ+QMbVp0GUaCj2/TR1Jao4jikZnTvttRyUU/U4yOa1hS7ZklUsGH4gUZGfV4UIfdVbZXDVfLll/1ejl/fHPO4exhT+r5490KuzS5CsqnKF9fK+ytw6Kez7fC/CPR/JQWIUQLIAoKsSYgnsLvHgn+bwQv8R0/W2wHBcyoofErxbIdGRkynzWhbE/+TKLXNEdVskOrJ+wDJERQYqyuRVJxM6mbaB7aEAjSQ2oMi2DLYgI/+w7b7PjP6NvcVAR3YmdIn1O+jQC4JYPpVLDvzTnZ+ne2gWaBvAUMfhWwG/KyHOfDHU1YImEEcEJJn88GgWp3prUAOpsLmQAw5+GVeEl3p4kAuWE5nrCyuDvMRI+F/N0ab71YsRpG1pOVuZZiz8F65IqD/uVuAPAha/LcaOB3Bx3umN4yAPNaRgGkEueAm+M/DHJTYHIxc+2EdOClynRbpWoMpLonbsPd7n3N2bpCvlep7qSG9OrLe7spDlXJ2HeuC4HsdNu/0Vk1CYa/G9EwvyWLBb67Ot1XIPSvO7nwvTHSQ+7z3OdJt1FX7lu2dWL0/55QW8aLmVLM48o7QPV+RJzW0lxNRWS5Wz49v/SOQx7IoEmJXrtWXzeurpun+O9+dbccZdZ44J+Xh6YvjUj9VN1scStUAtv98Xv75dE+pT+E7xdovVhPN+s8+H/6qWRB/2n6PA1pNDsXowc4Sgb+xVZVQrSOhObcF2vyg5B+gIoenI+yO301FEdbthGEVw0qGdYpLtpKRuwIqHgWgIodrswHMPApMitx5rf+ailZ+kwyKvOXjhK13R79P0Zui5o9h7KJp1b+7GYpr66ZfdppnNSRaDAEedqPmPPNHbnAMzX1fP3duuR0yMzxN1eVovK1H9HreilWcxUf00NCmv2ZXV+lfVAmvC7O832+k5bJkJ/TO+owW4gsta0nfbzbYviWDuucWhdT1u7u1XDQbfx8VmvXcs+Wt5Tl4YkQ0MqAit1yKisjJisSGctuehjzbPtISjn4I3i4npvtDYF2y/OKOZ3aJBenhllzTS5V8mDLtfXXtP842bZV3/eaUzRde+CgC3C/YRTi5QBQXJsX6dj8L4m5+c7A9uPCsIxYizwn//g8nJ8WT; ShowMpin=1733348752122; isProfileV2=false; cto_bundle=HyAxVV9ua3JsMXAwdGtIaEpMSEpJT3NWJTJCQzJ2SFZaQyUyQnpZbCUyQjJ1VHA3eklBRmlyNGtZa29mNlM2aGs1bXUlMkZ4TGJmaVNrSDdkVklqNWFtaXNTJTJCVmtqcW9YZHozbkoyNWkzcXA2JTJCQU9HemVkNElsRlpDTm8zTFQlMkZtNDJiOVZpVGpqd3dSeVd1NUNBQSUyRjZkTG9TbFglMkZYajhzRXowYXAxclI4NnhqNHZBWlFBSEYzd3ROUnNGYjVMbExqWGV2NmNYMXN2T2RtVW92T0klMkZHVyUyRlE1SkppanV5SUdKV212bE51TGdXdGNwOENGZE0zNWE5dnRWa2NBJTJCdktSMXRRTDh3STV6QnEyQ1hYUTR3R0d1VFRKQ0kyRVNUdlcxc2hiemJWZk5XS2dTUVpOZmpNQWhSYyUzRA; api_key=ud748TlJ; redirect=j%3A%7B%22id%22%3Anull%2C%22appname%22%3A%22DozenDiamondsKosh%22%2C%22appiconpath%22%3A%22%22%2C%22redirecturl%22%3A%22https%3A%2F%2Fdozendiamonds.com%22%2C%22description%22%3A%22des%22%7D; _uetsid=65e204f0b22411efaffb0b5f8365d233; _uetvid=c64cf900abf511ef857d55b8ba24b8c6; _ga=GA1.2.1467372255.1732625754; _ga_CDX93S7LDP=GS1.1.1733309126.8.0.1733309128.58.0.0; _csrf=S27CwZuZ96MzZ7aoLZaKi43s; express.sid=s%3Ad11i1OEYWEnQBZV4dFmi0ikeyxc9myUt.A3IRwPywuhIQMHCy9wkwjnfWQ3lTNqcQ%2FjCqRKUlHvs; WZRK_S_W6Z-864-9R6Z=%7B%22p%22%3A4%2C%22s%22%3A1733309969%2C%22t%22%3A1733311276%7D",
             'X-UserType': 'USER',
             'X-SourceID': 'WEB',
             'X-ClientLocalIP':'CLIENT_LOCAL_IP',
             'X-ClientPublicIP':'CLIENT_PUBLIC_IP',
             'X-MACAddress':'MAC_ADDRESS'
        }

        const response = await fetch(url, {
            method: 'GET',
            headers: headers
        });

        const data = await response.json();
        console.log("data", data);
        
        if (data?.message == "SUCCESS") {
            return res.status(200).send({ data: data });
        } else {
            return errorResponse(res, 400, "Failed", data?.status)
        }
    } catch (error) {
        console.log(error);
        
        return errorResponse(res, 500, "Internal Server Error", {
            code: "SERVER_ERROR",
            description: "An unexpected error occurred on the server.",
            suggestion:
                "Please try again later or contact support if the issue persists.",
        });
    }
}

const getangelOneCustomerPortflioGetPosition = async (req, res) => {
    try {
        const userID = req.params.id
        const accessToken = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "ANGELONE" }, raw: true });
        const token = accessToken?.broker_other_details?.jwtToken
        const apiKey = accessToken?.broker_api_credentials?.api_key;
 
        const url = `https://apiconnect.angelone.in/rest/secure/angelbroking/order/v1/getPosition`;
        const headers = {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
            'X-PrivateKey': `${apiKey}`,
            'Accept': 'application/json',
           "Cookie": "_gcl_au=1.1.996302322.1732625753; afUserId=b6f22e0d-45bb-42c7-a9ef-39fbd7f807ee-p; _tt_enable_cookie=1; _ttp=5Aw0Xj7SU5E7kuMxg5_JGuSvQ4O.tt.1; _fbp=fb.1.1732625755640.92371541380871170; _clck=qs9kj4%7C2%7Cfr7%7C0%7C1791; _gcl_gs=2.1.k1$i1732626568$u145810916; _gac_UA-1186489-17=1.1732626625.Cj0KCQiAgJa6BhCOARIsAMiL7V_ERD_4KCWdebyQF5eGl3eVQdH9ljSOwl7MCyZgqa0YKH-TOrtIozYaAp52EALw_wcB; _gcl_aw=GCL.1732626626.Cj0KCQiAgJa6BhCOARIsAMiL7V_ERD_4KCWdebyQF5eGl3eVQdH9ljSOwl7MCyZgqa0YKH-TOrtIozYaAp52EALw_wcB; WZRK_G=55a7f449757646ae874e373f8d3d9b15; rtab-aid=rtab-752a090c0aa74a49bcd3e84d23b83c88; TR-aid=4dbdcce6cb4e434db29f945bd4a59422; _gid=GA1.2.431697594.1733305487; AF_SYNC=1733305487592; prod_non_trade_access_token=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJhbmdlbCIsImV4cCI6MTczMzM5MTc1NSwiaWF0IjoxNzMzMzA1MzU1LCJ1c2VyRGF0YSI6eyJjb3VudHJ5X2NvZGUiOiIiLCJtb2Jfbm8iOiI5MzcwODA1ODQ1IiwidXNlcl9pZCI6IkFBQUE5MjE2NDUiLCJzb3VyY2UiOiIzIiwiYXBwX2lkIjoic3Bhcmstd2ViIiwiY3JlYXRlZF9hdCI6IjIwMjQtMTItMDRUMTU6MTI6MzUuNzY4NTI0ODQ3KzA1OjMwIiwiZGF0YUNlbnRlciI6IiJ9LCJ1c2VyX3R5cGUiOiJjbGllbnQiLCJ0b2tlbl90eXBlIjoibm9uX3RyYWRlX2FjY2Vzc190b2tlbiIsInNvdXJjZSI6IjMiLCJkZXZpY2VfaWQiOiI0NGQyZDA1OS1jOWEyLTQwN2YtOWY5My1kODFjMGY1MmFkOWQiLCJhY3QiOnt9LCJwcm9kdWN0cyI6eyJkZW1hdCI6eyJzdGF0dXMiOiJhY3RpdmUifSwibWYiOnsic3RhdHVzIjoiYWN0aXZlIn19fQ.KZpgCr0VU2mouL1644Hu-_aLjftMShMfC6AnqJkCJzc; prod_trade_access_token=eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX3R5cGUiOiJjbGllbnQiLCJ0b2tlbl90eXBlIjoidHJhZGVfYWNjZXNzX3Rva2VuIiwiZ21faWQiOjEwMiwic291cmNlIjoiMyIsImRldmljZV9pZCI6IjQ0ZDJkMDU5LWM5YTItNDA3Zi05ZjkzLWQ4MWMwZjUyYWQ5ZCIsImtpZCI6InRyYWRlX2tleV92MSIsIm9tbmVtYW5hZ2VyaWQiOjEwMiwicHJvZHVjdHMiOnsiZGVtYXQiOnsic3RhdHVzIjoiYWN0aXZlIn0sIm1mIjp7InN0YXR1cyI6ImFjdGl2ZSJ9fSwiaXNzIjoidHJhZGVfbG9naW5fc2VydmljZSIsInN1YiI6IkFBQUE5MjE2NDUiLCJleHAiOjE3MzMzOTE5NTIsIm5iZiI6MTczMzMwNTM3MiwiaWF0IjoxNzMzMzA1MzcyLCJqdGkiOiI1NGM2NmY2MS0zNGM1LTQ4N2YtYTQxOS04YTRlMGFkNmNhZTkiLCJUb2tlbiI6IiJ9.iDVUcI4KR5GlHhSic0QjaG22VUnNJvmuiz2fQAycpmrb771CsR_AX0-9RHpvfJMS5tetV0ZnCDAlPdLRaDv-emmfa7j0DJfg1R2n-sMU4kmt5b3987A-x_txW5yhffbZQiTOthkKKFFGVq1npQRRyG1ZRo9xUG7g8GoiuQ3whDI; ABUserCookie=eJzdVluP4koO/iujft4e5dqQfQNCQtJUpRNyrZdRruRWgYZASFb739eV7tGcoz2z0p7Ly0FCEJft+LM/2/WvJ3RKqjbHp6d/Piniglty8lKSn/7x5F3zC45pDvKV7RnrL+rKWRn4C16ZyDt8OcxC0MPuKk3z69U9NXkHyvlolomeVlZlGt5k8LgyrkbnyOnGeDGac+hvTOUrKJ1TETGlMqFZm2xAifoSU0JuOqEJyfDL48NQxYHGGfXpgZl0WvFo8vj9xuRTwR8dXeOig/EC/upE9G/ZzpRDAd+J7oFvowK9PhHMIqFL9iyjKR0sdcVbqs0b1VBlIW7TVjmTOThtbXtbGdVbAases53A5xgJs6+J6UfhegiFtoF4qlRclym99pngw5vgTDTbKHRaoillxvzVxoBqu0eu0SPV8ZDrATbAN3k3PEUSdg0O4hBfAZNVo4H5IAyPh9ukc9q0Ah+VqXzHGoqQxBkXYNVb0LFZjFwi9G3SKlwerlsWV0KVG+iOUeC0oaDVkeBPKa986M3FwPcsNGsCeTNqxHw0JCRn0CviwGZYOazbI2F5OvC1FWzHvWsPWIh6K4hkNPKNpWo10iMeUa2xwAZ8lJEItl3P4h1SqjRZgLl0nGvTkICfcwL/pwwwZuFH7SPROWfUqwqocxJEYH+FvDpltvMnhiUCH3FIWqPjlcL++krOx82F8z2Bnm57/kWSdrfnb/G+Lnp0KFGxeVl172YDhUtnZjp5ccmv5Z9KTeweZaDi35uaaiNj1eD+UmpCTKQz21Qoi0xXLiSQfhMX0X0hDjBQ+QMbVp0GUaCj2/TR1Jao4jikZnTvttRyUU/U4yOa1hS7ZklUsGH4gUZGfV4UIfdVbZXDVfLll/1ejl/fHPO4exhT+r5490KuzS5CsqnKF9fK+ytw6Kez7fC/CPR/JQWIUQLIAoKsSYgnsLvHgn+bwQv8R0/W2wHBcyoofErxbIdGRkynzWhbE/+TKLXNEdVskOrJ+wDJERQYqyuRVJxM6mbaB7aEAjSQ2oMi2DLYgI/+w7b7PjP6NvcVAR3YmdIn1O+jQC4JYPpVLDvzTnZ+ne2gWaBvAUMfhWwG/KyHOfDHU1YImEEcEJJn88GgWp3prUAOpsLmQAw5+GVeEl3p4kAuWE5nrCyuDvMRI+F/N0ab71YsRpG1pOVuZZiz8F65IqD/uVuAPAha/LcaOB3Bx3umN4yAPNaRgGkEueAm+M/DHJTYHIxc+2EdOClynRbpWoMpLonbsPd7n3N2bpCvlep7qSG9OrLe7spDlXJ2HeuC4HsdNu/0Vk1CYa/G9EwvyWLBb67Ot1XIPSvO7nwvTHSQ+7z3OdJt1FX7lu2dWL0/55QW8aLmVLM48o7QPV+RJzW0lxNRWS5Wz49v/SOQx7IoEmJXrtWXzeurpun+O9+dbccZdZ44J+Xh6YvjUj9VN1scStUAtv98Xv75dE+pT+E7xdovVhPN+s8+H/6qWRB/2n6PA1pNDsXowc4Sgb+xVZVQrSOhObcF2vyg5B+gIoenI+yO301FEdbthGEVw0qGdYpLtpKRuwIqHgWgIodrswHMPApMitx5rf+ailZ+kwyKvOXjhK13R79P0Zui5o9h7KJp1b+7GYpr66ZfdppnNSRaDAEedqPmPPNHbnAMzX1fP3duuR0yMzxN1eVovK1H9HreilWcxUf00NCmv2ZXV+lfVAmvC7O832+k5bJkJ/TO+owW4gsta0nfbzbYviWDuucWhdT1u7u1XDQbfx8VmvXcs+Wt5Tl4YkQ0MqAit1yKisjJisSGctuehjzbPtISjn4I3i4npvtDYF2y/OKOZ3aJBenhllzTS5V8mDLtfXXtP842bZV3/eaUzRde+CgC3C/YRTi5QBQXJsX6dj8L4m5+c7A9uPCsIxYizwn//g8nJ8WT; ShowMpin=1733348752122; isProfileV2=false; cto_bundle=HyAxVV9ua3JsMXAwdGtIaEpMSEpJT3NWJTJCQzJ2SFZaQyUyQnpZbCUyQjJ1VHA3eklBRmlyNGtZa29mNlM2aGs1bXUlMkZ4TGJmaVNrSDdkVklqNWFtaXNTJTJCVmtqcW9YZHozbkoyNWkzcXA2JTJCQU9HemVkNElsRlpDTm8zTFQlMkZtNDJiOVZpVGpqd3dSeVd1NUNBQSUyRjZkTG9TbFglMkZYajhzRXowYXAxclI4NnhqNHZBWlFBSEYzd3ROUnNGYjVMbExqWGV2NmNYMXN2T2RtVW92T0klMkZHVyUyRlE1SkppanV5SUdKV212bE51TGdXdGNwOENGZE0zNWE5dnRWa2NBJTJCdktSMXRRTDh3STV6QnEyQ1hYUTR3R0d1VFRKQ0kyRVNUdlcxc2hiemJWZk5XS2dTUVpOZmpNQWhSYyUzRA; api_key=ud748TlJ; redirect=j%3A%7B%22id%22%3Anull%2C%22appname%22%3A%22DozenDiamondsKosh%22%2C%22appiconpath%22%3A%22%22%2C%22redirecturl%22%3A%22https%3A%2F%2Fdozendiamonds.com%22%2C%22description%22%3A%22des%22%7D; _uetsid=65e204f0b22411efaffb0b5f8365d233; _uetvid=c64cf900abf511ef857d55b8ba24b8c6; _ga=GA1.2.1467372255.1732625754; _ga_CDX93S7LDP=GS1.1.1733309126.8.0.1733309128.58.0.0; _csrf=S27CwZuZ96MzZ7aoLZaKi43s; express.sid=s%3Ad11i1OEYWEnQBZV4dFmi0ikeyxc9myUt.A3IRwPywuhIQMHCy9wkwjnfWQ3lTNqcQ%2FjCqRKUlHvs; WZRK_S_W6Z-864-9R6Z=%7B%22p%22%3A4%2C%22s%22%3A1733309969%2C%22t%22%3A1733311276%7D",
             'X-UserType': 'USER',
             'X-SourceID': 'WEB',
             'X-ClientLocalIP':'CLIENT_LOCAL_IP',
             'X-ClientPublicIP':'CLIENT_PUBLIC_IP',
             'X-MACAddress':'MAC_ADDRESS'
        }

        const response = await fetch(url, {
            method: 'GET',
            headers: headers
        });

        const data = await response.json();
        console.log("data", data);
        
        if (data?.message == "SUCCESS") {
            return res.status(200).send({data:data}); // Return the response data; data)
        } else {
            return errorResponse(res, 400, "Failed", data?.status)
        }
    } catch (error) {
        console.log(error);
        
        return errorResponse(res, 500, "Internal Server Error", {
            code: "SERVER_ERROR",
            description: "An unexpected error occurred on the server.",
            suggestion:
                "Please try again later or contact support if the issue persists.",
        });
    }
}

const convertPositionangelOneCustomerPortflio = async( req ,res ) => {
    try {
        const userID = req.params.id
        const { exchange ,symboltoken,oldproducttype,newproducttype,tradingsymbol,symbolname,instrumenttype,priceden,pricenum,genden,gennum,precision,multiplier,boardlotsize,buyqty,sellqty,buyamount,sellamount,transactiontype,quantity,type} = req.body
        const accessToken = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "ANGELONE" }, raw: true });
        const token = accessToken?.broker_other_details?.jwtToken
        const apiKey = accessToken?.broker_api_credentials?.api_key;

        const url = `https://apiconnect.angelone.in/rest/secure/angelbroking/order/v1/convertPosition`;
        const headers = {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
            'X-PrivateKey': `${apiKey}`,
            'Accept': 'application/json',
           "Cookie": "_gcl_au=1.1.996302322.1732625753; afUserId=b6f22e0d-45bb-42c7-a9ef-39fbd7f807ee-p; _tt_enable_cookie=1; _ttp=5Aw0Xj7SU5E7kuMxg5_JGuSvQ4O.tt.1; _fbp=fb.1.1732625755640.92371541380871170; _clck=qs9kj4%7C2%7Cfr7%7C0%7C1791; _gcl_gs=2.1.k1$i1732626568$u145810916; _gac_UA-1186489-17=1.1732626625.Cj0KCQiAgJa6BhCOARIsAMiL7V_ERD_4KCWdebyQF5eGl3eVQdH9ljSOwl7MCyZgqa0YKH-TOrtIozYaAp52EALw_wcB; _gcl_aw=GCL.1732626626.Cj0KCQiAgJa6BhCOARIsAMiL7V_ERD_4KCWdebyQF5eGl3eVQdH9ljSOwl7MCyZgqa0YKH-TOrtIozYaAp52EALw_wcB; WZRK_G=55a7f449757646ae874e373f8d3d9b15; rtab-aid=rtab-752a090c0aa74a49bcd3e84d23b83c88; TR-aid=4dbdcce6cb4e434db29f945bd4a59422; _gid=GA1.2.431697594.1733305487; AF_SYNC=1733305487592; prod_non_trade_access_token=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJhbmdlbCIsImV4cCI6MTczMzM5MTc1NSwiaWF0IjoxNzMzMzA1MzU1LCJ1c2VyRGF0YSI6eyJjb3VudHJ5X2NvZGUiOiIiLCJtb2Jfbm8iOiI5MzcwODA1ODQ1IiwidXNlcl9pZCI6IkFBQUE5MjE2NDUiLCJzb3VyY2UiOiIzIiwiYXBwX2lkIjoic3Bhcmstd2ViIiwiY3JlYXRlZF9hdCI6IjIwMjQtMTItMDRUMTU6MTI6MzUuNzY4NTI0ODQ3KzA1OjMwIiwiZGF0YUNlbnRlciI6IiJ9LCJ1c2VyX3R5cGUiOiJjbGllbnQiLCJ0b2tlbl90eXBlIjoibm9uX3RyYWRlX2FjY2Vzc190b2tlbiIsInNvdXJjZSI6IjMiLCJkZXZpY2VfaWQiOiI0NGQyZDA1OS1jOWEyLTQwN2YtOWY5My1kODFjMGY1MmFkOWQiLCJhY3QiOnt9LCJwcm9kdWN0cyI6eyJkZW1hdCI6eyJzdGF0dXMiOiJhY3RpdmUifSwibWYiOnsic3RhdHVzIjoiYWN0aXZlIn19fQ.KZpgCr0VU2mouL1644Hu-_aLjftMShMfC6AnqJkCJzc; prod_trade_access_token=eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX3R5cGUiOiJjbGllbnQiLCJ0b2tlbl90eXBlIjoidHJhZGVfYWNjZXNzX3Rva2VuIiwiZ21faWQiOjEwMiwic291cmNlIjoiMyIsImRldmljZV9pZCI6IjQ0ZDJkMDU5LWM5YTItNDA3Zi05ZjkzLWQ4MWMwZjUyYWQ5ZCIsImtpZCI6InRyYWRlX2tleV92MSIsIm9tbmVtYW5hZ2VyaWQiOjEwMiwicHJvZHVjdHMiOnsiZGVtYXQiOnsic3RhdHVzIjoiYWN0aXZlIn0sIm1mIjp7InN0YXR1cyI6ImFjdGl2ZSJ9fSwiaXNzIjoidHJhZGVfbG9naW5fc2VydmljZSIsInN1YiI6IkFBQUE5MjE2NDUiLCJleHAiOjE3MzMzOTE5NTIsIm5iZiI6MTczMzMwNTM3MiwiaWF0IjoxNzMzMzA1MzcyLCJqdGkiOiI1NGM2NmY2MS0zNGM1LTQ4N2YtYTQxOS04YTRlMGFkNmNhZTkiLCJUb2tlbiI6IiJ9.iDVUcI4KR5GlHhSic0QjaG22VUnNJvmuiz2fQAycpmrb771CsR_AX0-9RHpvfJMS5tetV0ZnCDAlPdLRaDv-emmfa7j0DJfg1R2n-sMU4kmt5b3987A-x_txW5yhffbZQiTOthkKKFFGVq1npQRRyG1ZRo9xUG7g8GoiuQ3whDI; ABUserCookie=eJzdVluP4koO/iujft4e5dqQfQNCQtJUpRNyrZdRruRWgYZASFb739eV7tGcoz2z0p7Ly0FCEJft+LM/2/WvJ3RKqjbHp6d/Piniglty8lKSn/7x5F3zC45pDvKV7RnrL+rKWRn4C16ZyDt8OcxC0MPuKk3z69U9NXkHyvlolomeVlZlGt5k8LgyrkbnyOnGeDGac+hvTOUrKJ1TETGlMqFZm2xAifoSU0JuOqEJyfDL48NQxYHGGfXpgZl0WvFo8vj9xuRTwR8dXeOig/EC/upE9G/ZzpRDAd+J7oFvowK9PhHMIqFL9iyjKR0sdcVbqs0b1VBlIW7TVjmTOThtbXtbGdVbAases53A5xgJs6+J6UfhegiFtoF4qlRclym99pngw5vgTDTbKHRaoillxvzVxoBqu0eu0SPV8ZDrATbAN3k3PEUSdg0O4hBfAZNVo4H5IAyPh9ukc9q0Ah+VqXzHGoqQxBkXYNVb0LFZjFwi9G3SKlwerlsWV0KVG+iOUeC0oaDVkeBPKa986M3FwPcsNGsCeTNqxHw0JCRn0CviwGZYOazbI2F5OvC1FWzHvWsPWIh6K4hkNPKNpWo10iMeUa2xwAZ8lJEItl3P4h1SqjRZgLl0nGvTkICfcwL/pwwwZuFH7SPROWfUqwqocxJEYH+FvDpltvMnhiUCH3FIWqPjlcL++krOx82F8z2Bnm57/kWSdrfnb/G+Lnp0KFGxeVl172YDhUtnZjp5ccmv5Z9KTeweZaDi35uaaiNj1eD+UmpCTKQz21Qoi0xXLiSQfhMX0X0hDjBQ+QMbVp0GUaCj2/TR1Jao4jikZnTvttRyUU/U4yOa1hS7ZklUsGH4gUZGfV4UIfdVbZXDVfLll/1ejl/fHPO4exhT+r5490KuzS5CsqnKF9fK+ytw6Kez7fC/CPR/JQWIUQLIAoKsSYgnsLvHgn+bwQv8R0/W2wHBcyoofErxbIdGRkynzWhbE/+TKLXNEdVskOrJ+wDJERQYqyuRVJxM6mbaB7aEAjSQ2oMi2DLYgI/+w7b7PjP6NvcVAR3YmdIn1O+jQC4JYPpVLDvzTnZ+ne2gWaBvAUMfhWwG/KyHOfDHU1YImEEcEJJn88GgWp3prUAOpsLmQAw5+GVeEl3p4kAuWE5nrCyuDvMRI+F/N0ab71YsRpG1pOVuZZiz8F65IqD/uVuAPAha/LcaOB3Bx3umN4yAPNaRgGkEueAm+M/DHJTYHIxc+2EdOClynRbpWoMpLonbsPd7n3N2bpCvlep7qSG9OrLe7spDlXJ2HeuC4HsdNu/0Vk1CYa/G9EwvyWLBb67Ot1XIPSvO7nwvTHSQ+7z3OdJt1FX7lu2dWL0/55QW8aLmVLM48o7QPV+RJzW0lxNRWS5Wz49v/SOQx7IoEmJXrtWXzeurpun+O9+dbccZdZ44J+Xh6YvjUj9VN1scStUAtv98Xv75dE+pT+E7xdovVhPN+s8+H/6qWRB/2n6PA1pNDsXowc4Sgb+xVZVQrSOhObcF2vyg5B+gIoenI+yO301FEdbthGEVw0qGdYpLtpKRuwIqHgWgIodrswHMPApMitx5rf+ailZ+kwyKvOXjhK13R79P0Zui5o9h7KJp1b+7GYpr66ZfdppnNSRaDAEedqPmPPNHbnAMzX1fP3duuR0yMzxN1eVovK1H9HreilWcxUf00NCmv2ZXV+lfVAmvC7O832+k5bJkJ/TO+owW4gsta0nfbzbYviWDuucWhdT1u7u1XDQbfx8VmvXcs+Wt5Tl4YkQ0MqAit1yKisjJisSGctuehjzbPtISjn4I3i4npvtDYF2y/OKOZ3aJBenhllzTS5V8mDLtfXXtP842bZV3/eaUzRde+CgC3C/YRTi5QBQXJsX6dj8L4m5+c7A9uPCsIxYizwn//g8nJ8WT; ShowMpin=1733348752122; isProfileV2=false; cto_bundle=HyAxVV9ua3JsMXAwdGtIaEpMSEpJT3NWJTJCQzJ2SFZaQyUyQnpZbCUyQjJ1VHA3eklBRmlyNGtZa29mNlM2aGs1bXUlMkZ4TGJmaVNrSDdkVklqNWFtaXNTJTJCVmtqcW9YZHozbkoyNWkzcXA2JTJCQU9HemVkNElsRlpDTm8zTFQlMkZtNDJiOVZpVGpqd3dSeVd1NUNBQSUyRjZkTG9TbFglMkZYajhzRXowYXAxclI4NnhqNHZBWlFBSEYzd3ROUnNGYjVMbExqWGV2NmNYMXN2T2RtVW92T0klMkZHVyUyRlE1SkppanV5SUdKV212bE51TGdXdGNwOENGZE0zNWE5dnRWa2NBJTJCdktSMXRRTDh3STV6QnEyQ1hYUTR3R0d1VFRKQ0kyRVNUdlcxc2hiemJWZk5XS2dTUVpOZmpNQWhSYyUzRA; api_key=ud748TlJ; redirect=j%3A%7B%22id%22%3Anull%2C%22appname%22%3A%22DozenDiamondsKosh%22%2C%22appiconpath%22%3A%22%22%2C%22redirecturl%22%3A%22https%3A%2F%2Fdozendiamonds.com%22%2C%22description%22%3A%22des%22%7D; _uetsid=65e204f0b22411efaffb0b5f8365d233; _uetvid=c64cf900abf511ef857d55b8ba24b8c6; _ga=GA1.2.1467372255.1732625754; _ga_CDX93S7LDP=GS1.1.1733309126.8.0.1733309128.58.0.0; _csrf=S27CwZuZ96MzZ7aoLZaKi43s; express.sid=s%3Ad11i1OEYWEnQBZV4dFmi0ikeyxc9myUt.A3IRwPywuhIQMHCy9wkwjnfWQ3lTNqcQ%2FjCqRKUlHvs; WZRK_S_W6Z-864-9R6Z=%7B%22p%22%3A4%2C%22s%22%3A1733309969%2C%22t%22%3A1733311276%7D",
             'X-UserType': 'USER',
             'X-SourceID': 'WEB',
             'X-ClientLocalIP':'CLIENT_LOCAL_IP',
             'X-ClientPublicIP':'CLIENT_PUBLIC_IP',
             'X-MACAddress':'MAC_ADDRESS'
        }

       const requestBody = {
        exchange:exchange ,
        symboltoken:symboltoken,
        oldproducttype:oldproducttype,
        newproducttype:newproducttype,
        tradingsymbol:tradingsymbol,
        symbolname:symbolname,
        instrumenttype:instrumenttype,
        priceden:priceden,
        pricenum:pricenum,
        genden:genden,
        gennum: gennum,
        precision:precision,
        multiplier:multiplier,
        boardlotsize:boardlotsize,
        buyqty:buyqty,
        sellqty:sellqty,
        buyamount:buyamount,
        sellamount:sellamount,
        transactiontype:transactiontype,
        quantity:quantity,
        type:type
       }
        const response = await fetch(url, {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(requestBody),
            maxBodyLength: Infinity
        });

        const data = await response.json();
        console.log("data", data);

  if (data?.message == "SUCCESS") {
            return res.status(200).send({ data: data})
        } else {
            return errorResponse(res, 400, data?.message, data?.status)
        }
    } catch (error) {
        return errorResponse(res, 500, "Internal Server Error", {
            code: "SERVER_ERROR",
            description: "An unexpected error occurred on the server.",
            suggestion:
                "Please try again later or contact support if the issue persists.",
        });
    }
}

const getAngelOnePlaceOrder = async (req, res) => {
    try {
        const userID = req.params.id
        const { exchange,transactiontype,ordertype,variety, producttype,quantity ,duration,tradingsymbol} = req.body;
        const accessToken = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "ANGELONE" }, raw: true });
        const token = accessToken?.broker_other_details?.jwtToken
        const apiKey = accessToken?.broker_api_credentials?.api_key;
        const stockDetails = await dd_ticker_list.findOne({ where: { ticker_exchange: exchange ,ticker:tradingsymbol},raw: true });
        if (stockDetails == null) {
            errorResponse(res, 404, "Stock not found.");
          }

          const {ticker_security_code: securityCode } = stockDetails;
        const tokenSymbolList = {
            NSE: exchange === "NSE" ? [securityCode] : [null], // Wrap securityCode in an array
            BSE: exchange === "BSE" ? [securityCode] : [null], // Wrap securityCode in an array
          };
       
        const data1 = await getLtpStockListByTokenSymbolsAngelOne(tokenSymbolList, userID);
        console.log("data1", data1);
        const url = `https://apiconnect.angelone.in/rest/secure/angelbroking/order/v1/placeOrder`;
        const headers = {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
            'X-PrivateKey': `${apiKey}`,
            'Accept': 'application/json',
           "Cookie": "_gcl_au=1.1.996302322.1732625753; afUserId=b6f22e0d-45bb-42c7-a9ef-39fbd7f807ee-p; _tt_enable_cookie=1; _ttp=5Aw0Xj7SU5E7kuMxg5_JGuSvQ4O.tt.1; _fbp=fb.1.1732625755640.92371541380871170; _clck=qs9kj4%7C2%7Cfr7%7C0%7C1791; _gcl_gs=2.1.k1$i1732626568$u145810916; _gac_UA-1186489-17=1.1732626625.Cj0KCQiAgJa6BhCOARIsAMiL7V_ERD_4KCWdebyQF5eGl3eVQdH9ljSOwl7MCyZgqa0YKH-TOrtIozYaAp52EALw_wcB; _gcl_aw=GCL.1732626626.Cj0KCQiAgJa6BhCOARIsAMiL7V_ERD_4KCWdebyQF5eGl3eVQdH9ljSOwl7MCyZgqa0YKH-TOrtIozYaAp52EALw_wcB; WZRK_G=55a7f449757646ae874e373f8d3d9b15; rtab-aid=rtab-752a090c0aa74a49bcd3e84d23b83c88; TR-aid=4dbdcce6cb4e434db29f945bd4a59422; _gid=GA1.2.431697594.1733305487; AF_SYNC=1733305487592; prod_non_trade_access_token=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJhbmdlbCIsImV4cCI6MTczMzM5MTc1NSwiaWF0IjoxNzMzMzA1MzU1LCJ1c2VyRGF0YSI6eyJjb3VudHJ5X2NvZGUiOiIiLCJtb2Jfbm8iOiI5MzcwODA1ODQ1IiwidXNlcl9pZCI6IkFBQUE5MjE2NDUiLCJzb3VyY2UiOiIzIiwiYXBwX2lkIjoic3Bhcmstd2ViIiwiY3JlYXRlZF9hdCI6IjIwMjQtMTItMDRUMTU6MTI6MzUuNzY4NTI0ODQ3KzA1OjMwIiwiZGF0YUNlbnRlciI6IiJ9LCJ1c2VyX3R5cGUiOiJjbGllbnQiLCJ0b2tlbl90eXBlIjoibm9uX3RyYWRlX2FjY2Vzc190b2tlbiIsInNvdXJjZSI6IjMiLCJkZXZpY2VfaWQiOiI0NGQyZDA1OS1jOWEyLTQwN2YtOWY5My1kODFjMGY1MmFkOWQiLCJhY3QiOnt9LCJwcm9kdWN0cyI6eyJkZW1hdCI6eyJzdGF0dXMiOiJhY3RpdmUifSwibWYiOnsic3RhdHVzIjoiYWN0aXZlIn19fQ.KZpgCr0VU2mouL1644Hu-_aLjftMShMfC6AnqJkCJzc; prod_trade_access_token=eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX3R5cGUiOiJjbGllbnQiLCJ0b2tlbl90eXBlIjoidHJhZGVfYWNjZXNzX3Rva2VuIiwiZ21faWQiOjEwMiwic291cmNlIjoiMyIsImRldmljZV9pZCI6IjQ0ZDJkMDU5LWM5YTItNDA3Zi05ZjkzLWQ4MWMwZjUyYWQ5ZCIsImtpZCI6InRyYWRlX2tleV92MSIsIm9tbmVtYW5hZ2VyaWQiOjEwMiwicHJvZHVjdHMiOnsiZGVtYXQiOnsic3RhdHVzIjoiYWN0aXZlIn0sIm1mIjp7InN0YXR1cyI6ImFjdGl2ZSJ9fSwiaXNzIjoidHJhZGVfbG9naW5fc2VydmljZSIsInN1YiI6IkFBQUE5MjE2NDUiLCJleHAiOjE3MzMzOTE5NTIsIm5iZiI6MTczMzMwNTM3MiwiaWF0IjoxNzMzMzA1MzcyLCJqdGkiOiI1NGM2NmY2MS0zNGM1LTQ4N2YtYTQxOS04YTRlMGFkNmNhZTkiLCJUb2tlbiI6IiJ9.iDVUcI4KR5GlHhSic0QjaG22VUnNJvmuiz2fQAycpmrb771CsR_AX0-9RHpvfJMS5tetV0ZnCDAlPdLRaDv-emmfa7j0DJfg1R2n-sMU4kmt5b3987A-x_txW5yhffbZQiTOthkKKFFGVq1npQRRyG1ZRo9xUG7g8GoiuQ3whDI; ABUserCookie=eJzdVluP4koO/iujft4e5dqQfQNCQtJUpRNyrZdRruRWgYZASFb739eV7tGcoz2z0p7Ly0FCEJft+LM/2/WvJ3RKqjbHp6d/Piniglty8lKSn/7x5F3zC45pDvKV7RnrL+rKWRn4C16ZyDt8OcxC0MPuKk3z69U9NXkHyvlolomeVlZlGt5k8LgyrkbnyOnGeDGac+hvTOUrKJ1TETGlMqFZm2xAifoSU0JuOqEJyfDL48NQxYHGGfXpgZl0WvFo8vj9xuRTwR8dXeOig/EC/upE9G/ZzpRDAd+J7oFvowK9PhHMIqFL9iyjKR0sdcVbqs0b1VBlIW7TVjmTOThtbXtbGdVbAases53A5xgJs6+J6UfhegiFtoF4qlRclym99pngw5vgTDTbKHRaoillxvzVxoBqu0eu0SPV8ZDrATbAN3k3PEUSdg0O4hBfAZNVo4H5IAyPh9ukc9q0Ah+VqXzHGoqQxBkXYNVb0LFZjFwi9G3SKlwerlsWV0KVG+iOUeC0oaDVkeBPKa986M3FwPcsNGsCeTNqxHw0JCRn0CviwGZYOazbI2F5OvC1FWzHvWsPWIh6K4hkNPKNpWo10iMeUa2xwAZ8lJEItl3P4h1SqjRZgLl0nGvTkICfcwL/pwwwZuFH7SPROWfUqwqocxJEYH+FvDpltvMnhiUCH3FIWqPjlcL++krOx82F8z2Bnm57/kWSdrfnb/G+Lnp0KFGxeVl172YDhUtnZjp5ccmv5Z9KTeweZaDi35uaaiNj1eD+UmpCTKQz21Qoi0xXLiSQfhMX0X0hDjBQ+QMbVp0GUaCj2/TR1Jao4jikZnTvttRyUU/U4yOa1hS7ZklUsGH4gUZGfV4UIfdVbZXDVfLll/1ejl/fHPO4exhT+r5490KuzS5CsqnKF9fK+ytw6Kez7fC/CPR/JQWIUQLIAoKsSYgnsLvHgn+bwQv8R0/W2wHBcyoofErxbIdGRkynzWhbE/+TKLXNEdVskOrJ+wDJERQYqyuRVJxM6mbaB7aEAjSQ2oMi2DLYgI/+w7b7PjP6NvcVAR3YmdIn1O+jQC4JYPpVLDvzTnZ+ne2gWaBvAUMfhWwG/KyHOfDHU1YImEEcEJJn88GgWp3prUAOpsLmQAw5+GVeEl3p4kAuWE5nrCyuDvMRI+F/N0ab71YsRpG1pOVuZZiz8F65IqD/uVuAPAha/LcaOB3Bx3umN4yAPNaRgGkEueAm+M/DHJTYHIxc+2EdOClynRbpWoMpLonbsPd7n3N2bpCvlep7qSG9OrLe7spDlXJ2HeuC4HsdNu/0Vk1CYa/G9EwvyWLBb67Ot1XIPSvO7nwvTHSQ+7z3OdJt1FX7lu2dWL0/55QW8aLmVLM48o7QPV+RJzW0lxNRWS5Wz49v/SOQx7IoEmJXrtWXzeurpun+O9+dbccZdZ44J+Xh6YvjUj9VN1scStUAtv98Xv75dE+pT+E7xdovVhPN+s8+H/6qWRB/2n6PA1pNDsXowc4Sgb+xVZVQrSOhObcF2vyg5B+gIoenI+yO301FEdbthGEVw0qGdYpLtpKRuwIqHgWgIodrswHMPApMitx5rf+ailZ+kwyKvOXjhK13R79P0Zui5o9h7KJp1b+7GYpr66ZfdppnNSRaDAEedqPmPPNHbnAMzX1fP3duuR0yMzxN1eVovK1H9HreilWcxUf00NCmv2ZXV+lfVAmvC7O832+k5bJkJ/TO+owW4gsta0nfbzbYviWDuucWhdT1u7u1XDQbfx8VmvXcs+Wt5Tl4YkQ0MqAit1yKisjJisSGctuehjzbPtISjn4I3i4npvtDYF2y/OKOZ3aJBenhllzTS5V8mDLtfXXtP842bZV3/eaUzRde+CgC3C/YRTi5QBQXJsX6dj8L4m5+c7A9uPCsIxYizwn//g8nJ8WT; ShowMpin=1733348752122; isProfileV2=false; cto_bundle=HyAxVV9ua3JsMXAwdGtIaEpMSEpJT3NWJTJCQzJ2SFZaQyUyQnpZbCUyQjJ1VHA3eklBRmlyNGtZa29mNlM2aGs1bXUlMkZ4TGJmaVNrSDdkVklqNWFtaXNTJTJCVmtqcW9YZHozbkoyNWkzcXA2JTJCQU9HemVkNElsRlpDTm8zTFQlMkZtNDJiOVZpVGpqd3dSeVd1NUNBQSUyRjZkTG9TbFglMkZYajhzRXowYXAxclI4NnhqNHZBWlFBSEYzd3ROUnNGYjVMbExqWGV2NmNYMXN2T2RtVW92T0klMkZHVyUyRlE1SkppanV5SUdKV212bE51TGdXdGNwOENGZE0zNWE5dnRWa2NBJTJCdktSMXRRTDh3STV6QnEyQ1hYUTR3R0d1VFRKQ0kyRVNUdlcxc2hiemJWZk5XS2dTUVpOZmpNQWhSYyUzRA; api_key=ud748TlJ; redirect=j%3A%7B%22id%22%3Anull%2C%22appname%22%3A%22DozenDiamondsKosh%22%2C%22appiconpath%22%3A%22%22%2C%22redirecturl%22%3A%22https%3A%2F%2Fdozendiamonds.com%22%2C%22description%22%3A%22des%22%7D; _uetsid=65e204f0b22411efaffb0b5f8365d233; _uetvid=c64cf900abf511ef857d55b8ba24b8c6; _ga=GA1.2.1467372255.1732625754; _ga_CDX93S7LDP=GS1.1.1733309126.8.0.1733309128.58.0.0; _csrf=S27CwZuZ96MzZ7aoLZaKi43s; express.sid=s%3Ad11i1OEYWEnQBZV4dFmi0ikeyxc9myUt.A3IRwPywuhIQMHCy9wkwjnfWQ3lTNqcQ%2FjCqRKUlHvs; WZRK_S_W6Z-864-9R6Z=%7B%22p%22%3A4%2C%22s%22%3A1733309969%2C%22t%22%3A1733311276%7D",
             'X-UserType': 'USER',
             'X-SourceID': 'WEB',
             'X-ClientLocalIP':'CLIENT_LOCAL_IP',
             'X-ClientPublicIP':'CLIENT_PUBLIC_IP',
             'X-MACAddress':'MAC_ADDRESS'
        }

        const requestBody = {
            variety:variety,
            tradingsymbol:data1?.fetched[0]?.tradingSymbol,
            symboltoken:data1?.fetched[0]?.symbolToken,
            transactiontype:transactiontype,
            exchange:exchange,
            ordertype:ordertype,
            producttype:producttype,
            duration:duration,
            price:data1?.fetched[0]?.ltp,
            quantity:quantity,
            squareoff:"0",
            stoploss:"0",
        }

        const response = await fetch(url, {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(requestBody),
            maxBodyLength: Infinity
        });

        if (!response.ok) {
            throw new Error(`Error: ${response.statusText}`);
        }
       

        const data = await response.json();
        if (data?.message == "SUCCESS") {
            return res.status(200).send({  data: data})
        } else {
            return errorResponse(res, 400, data?.message, data?.status)
        }
    } catch (error) {
        return errorResponse(res, 500, "Internal Server Error", {
            code: "SERVER_ERROR",
            description: "An unexpected error occurred on the server.",
            suggestion:
                "Please try again later or contact support if the issue persists.",
        });
    }
}

const getAngelOneModifyOrder = async (req, res) => {
    try {
        const {  exchange, tradingsymbol,variety,orderid,ordertype, producttype,symboltoken,quantity ,duration ,price} = req.body;
        const userID = req.params.id
        const accessToken = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "ANGELONE" }, raw: true });
        const token = accessToken?.broker_other_details?.jwtToken
        const apiKey = accessToken?.broker_api_credentials?.api_key;
        const url = 'https://apiconnect.angelone.in/rest/secure/angelbroking/order/v1/modifyOrder';
        const headers = {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
            'X-PrivateKey': `${apiKey}`,
            'Accept': 'application/json',
           "Cookie": "_gcl_au=1.1.996302322.1732625753; afUserId=b6f22e0d-45bb-42c7-a9ef-39fbd7f807ee-p; _tt_enable_cookie=1; _ttp=5Aw0Xj7SU5E7kuMxg5_JGuSvQ4O.tt.1; _fbp=fb.1.1732625755640.92371541380871170; _clck=qs9kj4%7C2%7Cfr7%7C0%7C1791; _gcl_gs=2.1.k1$i1732626568$u145810916; _gac_UA-1186489-17=1.1732626625.Cj0KCQiAgJa6BhCOARIsAMiL7V_ERD_4KCWdebyQF5eGl3eVQdH9ljSOwl7MCyZgqa0YKH-TOrtIozYaAp52EALw_wcB; _gcl_aw=GCL.1732626626.Cj0KCQiAgJa6BhCOARIsAMiL7V_ERD_4KCWdebyQF5eGl3eVQdH9ljSOwl7MCyZgqa0YKH-TOrtIozYaAp52EALw_wcB; WZRK_G=55a7f449757646ae874e373f8d3d9b15; rtab-aid=rtab-752a090c0aa74a49bcd3e84d23b83c88; TR-aid=4dbdcce6cb4e434db29f945bd4a59422; _gid=GA1.2.431697594.1733305487; AF_SYNC=1733305487592; prod_non_trade_access_token=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJhbmdlbCIsImV4cCI6MTczMzM5MTc1NSwiaWF0IjoxNzMzMzA1MzU1LCJ1c2VyRGF0YSI6eyJjb3VudHJ5X2NvZGUiOiIiLCJtb2Jfbm8iOiI5MzcwODA1ODQ1IiwidXNlcl9pZCI6IkFBQUE5MjE2NDUiLCJzb3VyY2UiOiIzIiwiYXBwX2lkIjoic3Bhcmstd2ViIiwiY3JlYXRlZF9hdCI6IjIwMjQtMTItMDRUMTU6MTI6MzUuNzY4NTI0ODQ3KzA1OjMwIiwiZGF0YUNlbnRlciI6IiJ9LCJ1c2VyX3R5cGUiOiJjbGllbnQiLCJ0b2tlbl90eXBlIjoibm9uX3RyYWRlX2FjY2Vzc190b2tlbiIsInNvdXJjZSI6IjMiLCJkZXZpY2VfaWQiOiI0NGQyZDA1OS1jOWEyLTQwN2YtOWY5My1kODFjMGY1MmFkOWQiLCJhY3QiOnt9LCJwcm9kdWN0cyI6eyJkZW1hdCI6eyJzdGF0dXMiOiJhY3RpdmUifSwibWYiOnsic3RhdHVzIjoiYWN0aXZlIn19fQ.KZpgCr0VU2mouL1644Hu-_aLjftMShMfC6AnqJkCJzc; prod_trade_access_token=eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX3R5cGUiOiJjbGllbnQiLCJ0b2tlbl90eXBlIjoidHJhZGVfYWNjZXNzX3Rva2VuIiwiZ21faWQiOjEwMiwic291cmNlIjoiMyIsImRldmljZV9pZCI6IjQ0ZDJkMDU5LWM5YTItNDA3Zi05ZjkzLWQ4MWMwZjUyYWQ5ZCIsImtpZCI6InRyYWRlX2tleV92MSIsIm9tbmVtYW5hZ2VyaWQiOjEwMiwicHJvZHVjdHMiOnsiZGVtYXQiOnsic3RhdHVzIjoiYWN0aXZlIn0sIm1mIjp7InN0YXR1cyI6ImFjdGl2ZSJ9fSwiaXNzIjoidHJhZGVfbG9naW5fc2VydmljZSIsInN1YiI6IkFBQUE5MjE2NDUiLCJleHAiOjE3MzMzOTE5NTIsIm5iZiI6MTczMzMwNTM3MiwiaWF0IjoxNzMzMzA1MzcyLCJqdGkiOiI1NGM2NmY2MS0zNGM1LTQ4N2YtYTQxOS04YTRlMGFkNmNhZTkiLCJUb2tlbiI6IiJ9.iDVUcI4KR5GlHhSic0QjaG22VUnNJvmuiz2fQAycpmrb771CsR_AX0-9RHpvfJMS5tetV0ZnCDAlPdLRaDv-emmfa7j0DJfg1R2n-sMU4kmt5b3987A-x_txW5yhffbZQiTOthkKKFFGVq1npQRRyG1ZRo9xUG7g8GoiuQ3whDI; ABUserCookie=eJzdVluP4koO/iujft4e5dqQfQNCQtJUpRNyrZdRruRWgYZASFb739eV7tGcoz2z0p7Ly0FCEJft+LM/2/WvJ3RKqjbHp6d/Piniglty8lKSn/7x5F3zC45pDvKV7RnrL+rKWRn4C16ZyDt8OcxC0MPuKk3z69U9NXkHyvlolomeVlZlGt5k8LgyrkbnyOnGeDGac+hvTOUrKJ1TETGlMqFZm2xAifoSU0JuOqEJyfDL48NQxYHGGfXpgZl0WvFo8vj9xuRTwR8dXeOig/EC/upE9G/ZzpRDAd+J7oFvowK9PhHMIqFL9iyjKR0sdcVbqs0b1VBlIW7TVjmTOThtbXtbGdVbAases53A5xgJs6+J6UfhegiFtoF4qlRclym99pngw5vgTDTbKHRaoillxvzVxoBqu0eu0SPV8ZDrATbAN3k3PEUSdg0O4hBfAZNVo4H5IAyPh9ukc9q0Ah+VqXzHGoqQxBkXYNVb0LFZjFwi9G3SKlwerlsWV0KVG+iOUeC0oaDVkeBPKa986M3FwPcsNGsCeTNqxHw0JCRn0CviwGZYOazbI2F5OvC1FWzHvWsPWIh6K4hkNPKNpWo10iMeUa2xwAZ8lJEItl3P4h1SqjRZgLl0nGvTkICfcwL/pwwwZuFH7SPROWfUqwqocxJEYH+FvDpltvMnhiUCH3FIWqPjlcL++krOx82F8z2Bnm57/kWSdrfnb/G+Lnp0KFGxeVl172YDhUtnZjp5ccmv5Z9KTeweZaDi35uaaiNj1eD+UmpCTKQz21Qoi0xXLiSQfhMX0X0hDjBQ+QMbVp0GUaCj2/TR1Jao4jikZnTvttRyUU/U4yOa1hS7ZklUsGH4gUZGfV4UIfdVbZXDVfLll/1ejl/fHPO4exhT+r5490KuzS5CsqnKF9fK+ytw6Kez7fC/CPR/JQWIUQLIAoKsSYgnsLvHgn+bwQv8R0/W2wHBcyoofErxbIdGRkynzWhbE/+TKLXNEdVskOrJ+wDJERQYqyuRVJxM6mbaB7aEAjSQ2oMi2DLYgI/+w7b7PjP6NvcVAR3YmdIn1O+jQC4JYPpVLDvzTnZ+ne2gWaBvAUMfhWwG/KyHOfDHU1YImEEcEJJn88GgWp3prUAOpsLmQAw5+GVeEl3p4kAuWE5nrCyuDvMRI+F/N0ab71YsRpG1pOVuZZiz8F65IqD/uVuAPAha/LcaOB3Bx3umN4yAPNaRgGkEueAm+M/DHJTYHIxc+2EdOClynRbpWoMpLonbsPd7n3N2bpCvlep7qSG9OrLe7spDlXJ2HeuC4HsdNu/0Vk1CYa/G9EwvyWLBb67Ot1XIPSvO7nwvTHSQ+7z3OdJt1FX7lu2dWL0/55QW8aLmVLM48o7QPV+RJzW0lxNRWS5Wz49v/SOQx7IoEmJXrtWXzeurpun+O9+dbccZdZ44J+Xh6YvjUj9VN1scStUAtv98Xv75dE+pT+E7xdovVhPN+s8+H/6qWRB/2n6PA1pNDsXowc4Sgb+xVZVQrSOhObcF2vyg5B+gIoenI+yO301FEdbthGEVw0qGdYpLtpKRuwIqHgWgIodrswHMPApMitx5rf+ailZ+kwyKvOXjhK13R79P0Zui5o9h7KJp1b+7GYpr66ZfdppnNSRaDAEedqPmPPNHbnAMzX1fP3duuR0yMzxN1eVovK1H9HreilWcxUf00NCmv2ZXV+lfVAmvC7O832+k5bJkJ/TO+owW4gsta0nfbzbYviWDuucWhdT1u7u1XDQbfx8VmvXcs+Wt5Tl4YkQ0MqAit1yKisjJisSGctuehjzbPtISjn4I3i4npvtDYF2y/OKOZ3aJBenhllzTS5V8mDLtfXXtP842bZV3/eaUzRde+CgC3C/YRTi5QBQXJsX6dj8L4m5+c7A9uPCsIxYizwn//g8nJ8WT; ShowMpin=1733348752122; isProfileV2=false; cto_bundle=HyAxVV9ua3JsMXAwdGtIaEpMSEpJT3NWJTJCQzJ2SFZaQyUyQnpZbCUyQjJ1VHA3eklBRmlyNGtZa29mNlM2aGs1bXUlMkZ4TGJmaVNrSDdkVklqNWFtaXNTJTJCVmtqcW9YZHozbkoyNWkzcXA2JTJCQU9HemVkNElsRlpDTm8zTFQlMkZtNDJiOVZpVGpqd3dSeVd1NUNBQSUyRjZkTG9TbFglMkZYajhzRXowYXAxclI4NnhqNHZBWlFBSEYzd3ROUnNGYjVMbExqWGV2NmNYMXN2T2RtVW92T0klMkZHVyUyRlE1SkppanV5SUdKV212bE51TGdXdGNwOENGZE0zNWE5dnRWa2NBJTJCdktSMXRRTDh3STV6QnEyQ1hYUTR3R0d1VFRKQ0kyRVNUdlcxc2hiemJWZk5XS2dTUVpOZmpNQWhSYyUzRA; api_key=ud748TlJ; redirect=j%3A%7B%22id%22%3Anull%2C%22appname%22%3A%22DozenDiamondsKosh%22%2C%22appiconpath%22%3A%22%22%2C%22redirecturl%22%3A%22https%3A%2F%2Fdozendiamonds.com%22%2C%22description%22%3A%22des%22%7D; _uetsid=65e204f0b22411efaffb0b5f8365d233; _uetvid=c64cf900abf511ef857d55b8ba24b8c6; _ga=GA1.2.1467372255.1732625754; _ga_CDX93S7LDP=GS1.1.1733309126.8.0.1733309128.58.0.0; _csrf=S27CwZuZ96MzZ7aoLZaKi43s; express.sid=s%3Ad11i1OEYWEnQBZV4dFmi0ikeyxc9myUt.A3IRwPywuhIQMHCy9wkwjnfWQ3lTNqcQ%2FjCqRKUlHvs; WZRK_S_W6Z-864-9R6Z=%7B%22p%22%3A4%2C%22s%22%3A1733309969%2C%22t%22%3A1733311276%7D",
             'X-UserType': 'USER',
             'X-SourceID': 'WEB',
             'X-ClientLocalIP':'CLIENT_LOCAL_IP',
             'X-ClientPublicIP':'CLIENT_PUBLIC_IP',
             'X-MACAddress':'MAC_ADDRESS'
        }

        const requestBody = {
           variety:variety,
           orderid:orderid,
           ordertype:ordertype,
           producttype:producttype,
           duration:duration,
           price:price,
           quantity:quantity,
            tradingsymbol:tradingsymbol,
            symboltoken :symboltoken,
           exchange:exchange,

        }

        const response = await fetch(url, {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(requestBody),
            maxBodyLength: Infinity
        });

        if (!response.ok) {
            throw new Error(`Error: ${response.statusText}`);
        }

        const data = await response.json();
        console.log("data", data)
        if (data?.message == "SUCCESS") {
            return res.status(200).send({  data: data})
        } else {
            return errorResponse(res, 400, data?.message, data?.status)
        }
    } catch (error) {
        return errorResponse(res, 500, "Internal Server Error", {
            code: "SERVER_ERROR",
            description: "An unexpected error occurred on the server.",
            suggestion:
                "Please try again later or contact support if the issue persists.",
        });
    }
}

const angelOneCancelOrder = async (req, res) => {
    try {
        const {  variety,orderid} = req.body;
        const userID = req.params.id
        const accessToken = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "ANGELONE" }, raw: true });
        const token = accessToken?.broker_other_details?.jwtToken
        const apiKey = accessToken?.broker_api_credentials?.api_key;
        const url = 'https://apiconnect.angelone.in/rest/secure/angelbroking/order/v1/cancelOrder';
        const headers = {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
            'X-PrivateKey': `${apiKey}`,
            'Accept': 'application/json',
           "Cookie": "_gcl_au=1.1.996302322.1732625753; afUserId=b6f22e0d-45bb-42c7-a9ef-39fbd7f807ee-p; _tt_enable_cookie=1; _ttp=5Aw0Xj7SU5E7kuMxg5_JGuSvQ4O.tt.1; _fbp=fb.1.1732625755640.92371541380871170; _clck=qs9kj4%7C2%7Cfr7%7C0%7C1791; _gcl_gs=2.1.k1$i1732626568$u145810916; _gac_UA-1186489-17=1.1732626625.Cj0KCQiAgJa6BhCOARIsAMiL7V_ERD_4KCWdebyQF5eGl3eVQdH9ljSOwl7MCyZgqa0YKH-TOrtIozYaAp52EALw_wcB; _gcl_aw=GCL.1732626626.Cj0KCQiAgJa6BhCOARIsAMiL7V_ERD_4KCWdebyQF5eGl3eVQdH9ljSOwl7MCyZgqa0YKH-TOrtIozYaAp52EALw_wcB; WZRK_G=55a7f449757646ae874e373f8d3d9b15; rtab-aid=rtab-752a090c0aa74a49bcd3e84d23b83c88; TR-aid=4dbdcce6cb4e434db29f945bd4a59422; _gid=GA1.2.431697594.1733305487; AF_SYNC=1733305487592; prod_non_trade_access_token=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJhbmdlbCIsImV4cCI6MTczMzM5MTc1NSwiaWF0IjoxNzMzMzA1MzU1LCJ1c2VyRGF0YSI6eyJjb3VudHJ5X2NvZGUiOiIiLCJtb2Jfbm8iOiI5MzcwODA1ODQ1IiwidXNlcl9pZCI6IkFBQUE5MjE2NDUiLCJzb3VyY2UiOiIzIiwiYXBwX2lkIjoic3Bhcmstd2ViIiwiY3JlYXRlZF9hdCI6IjIwMjQtMTItMDRUMTU6MTI6MzUuNzY4NTI0ODQ3KzA1OjMwIiwiZGF0YUNlbnRlciI6IiJ9LCJ1c2VyX3R5cGUiOiJjbGllbnQiLCJ0b2tlbl90eXBlIjoibm9uX3RyYWRlX2FjY2Vzc190b2tlbiIsInNvdXJjZSI6IjMiLCJkZXZpY2VfaWQiOiI0NGQyZDA1OS1jOWEyLTQwN2YtOWY5My1kODFjMGY1MmFkOWQiLCJhY3QiOnt9LCJwcm9kdWN0cyI6eyJkZW1hdCI6eyJzdGF0dXMiOiJhY3RpdmUifSwibWYiOnsic3RhdHVzIjoiYWN0aXZlIn19fQ.KZpgCr0VU2mouL1644Hu-_aLjftMShMfC6AnqJkCJzc; prod_trade_access_token=eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX3R5cGUiOiJjbGllbnQiLCJ0b2tlbl90eXBlIjoidHJhZGVfYWNjZXNzX3Rva2VuIiwiZ21faWQiOjEwMiwic291cmNlIjoiMyIsImRldmljZV9pZCI6IjQ0ZDJkMDU5LWM5YTItNDA3Zi05ZjkzLWQ4MWMwZjUyYWQ5ZCIsImtpZCI6InRyYWRlX2tleV92MSIsIm9tbmVtYW5hZ2VyaWQiOjEwMiwicHJvZHVjdHMiOnsiZGVtYXQiOnsic3RhdHVzIjoiYWN0aXZlIn0sIm1mIjp7InN0YXR1cyI6ImFjdGl2ZSJ9fSwiaXNzIjoidHJhZGVfbG9naW5fc2VydmljZSIsInN1YiI6IkFBQUE5MjE2NDUiLCJleHAiOjE3MzMzOTE5NTIsIm5iZiI6MTczMzMwNTM3MiwiaWF0IjoxNzMzMzA1MzcyLCJqdGkiOiI1NGM2NmY2MS0zNGM1LTQ4N2YtYTQxOS04YTRlMGFkNmNhZTkiLCJUb2tlbiI6IiJ9.iDVUcI4KR5GlHhSic0QjaG22VUnNJvmuiz2fQAycpmrb771CsR_AX0-9RHpvfJMS5tetV0ZnCDAlPdLRaDv-emmfa7j0DJfg1R2n-sMU4kmt5b3987A-x_txW5yhffbZQiTOthkKKFFGVq1npQRRyG1ZRo9xUG7g8GoiuQ3whDI; ABUserCookie=eJzdVluP4koO/iujft4e5dqQfQNCQtJUpRNyrZdRruRWgYZASFb739eV7tGcoz2z0p7Ly0FCEJft+LM/2/WvJ3RKqjbHp6d/Piniglty8lKSn/7x5F3zC45pDvKV7RnrL+rKWRn4C16ZyDt8OcxC0MPuKk3z69U9NXkHyvlolomeVlZlGt5k8LgyrkbnyOnGeDGac+hvTOUrKJ1TETGlMqFZm2xAifoSU0JuOqEJyfDL48NQxYHGGfXpgZl0WvFo8vj9xuRTwR8dXeOig/EC/upE9G/ZzpRDAd+J7oFvowK9PhHMIqFL9iyjKR0sdcVbqs0b1VBlIW7TVjmTOThtbXtbGdVbAases53A5xgJs6+J6UfhegiFtoF4qlRclym99pngw5vgTDTbKHRaoillxvzVxoBqu0eu0SPV8ZDrATbAN3k3PEUSdg0O4hBfAZNVo4H5IAyPh9ukc9q0Ah+VqXzHGoqQxBkXYNVb0LFZjFwi9G3SKlwerlsWV0KVG+iOUeC0oaDVkeBPKa986M3FwPcsNGsCeTNqxHw0JCRn0CviwGZYOazbI2F5OvC1FWzHvWsPWIh6K4hkNPKNpWo10iMeUa2xwAZ8lJEItl3P4h1SqjRZgLl0nGvTkICfcwL/pwwwZuFH7SPROWfUqwqocxJEYH+FvDpltvMnhiUCH3FIWqPjlcL++krOx82F8z2Bnm57/kWSdrfnb/G+Lnp0KFGxeVl172YDhUtnZjp5ccmv5Z9KTeweZaDi35uaaiNj1eD+UmpCTKQz21Qoi0xXLiSQfhMX0X0hDjBQ+QMbVp0GUaCj2/TR1Jao4jikZnTvttRyUU/U4yOa1hS7ZklUsGH4gUZGfV4UIfdVbZXDVfLll/1ejl/fHPO4exhT+r5490KuzS5CsqnKF9fK+ytw6Kez7fC/CPR/JQWIUQLIAoKsSYgnsLvHgn+bwQv8R0/W2wHBcyoofErxbIdGRkynzWhbE/+TKLXNEdVskOrJ+wDJERQYqyuRVJxM6mbaB7aEAjSQ2oMi2DLYgI/+w7b7PjP6NvcVAR3YmdIn1O+jQC4JYPpVLDvzTnZ+ne2gWaBvAUMfhWwG/KyHOfDHU1YImEEcEJJn88GgWp3prUAOpsLmQAw5+GVeEl3p4kAuWE5nrCyuDvMRI+F/N0ab71YsRpG1pOVuZZiz8F65IqD/uVuAPAha/LcaOB3Bx3umN4yAPNaRgGkEueAm+M/DHJTYHIxc+2EdOClynRbpWoMpLonbsPd7n3N2bpCvlep7qSG9OrLe7spDlXJ2HeuC4HsdNu/0Vk1CYa/G9EwvyWLBb67Ot1XIPSvO7nwvTHSQ+7z3OdJt1FX7lu2dWL0/55QW8aLmVLM48o7QPV+RJzW0lxNRWS5Wz49v/SOQx7IoEmJXrtWXzeurpun+O9+dbccZdZ44J+Xh6YvjUj9VN1scStUAtv98Xv75dE+pT+E7xdovVhPN+s8+H/6qWRB/2n6PA1pNDsXowc4Sgb+xVZVQrSOhObcF2vyg5B+gIoenI+yO301FEdbthGEVw0qGdYpLtpKRuwIqHgWgIodrswHMPApMitx5rf+ailZ+kwyKvOXjhK13R79P0Zui5o9h7KJp1b+7GYpr66ZfdppnNSRaDAEedqPmPPNHbnAMzX1fP3duuR0yMzxN1eVovK1H9HreilWcxUf00NCmv2ZXV+lfVAmvC7O832+k5bJkJ/TO+owW4gsta0nfbzbYviWDuucWhdT1u7u1XDQbfx8VmvXcs+Wt5Tl4YkQ0MqAit1yKisjJisSGctuehjzbPtISjn4I3i4npvtDYF2y/OKOZ3aJBenhllzTS5V8mDLtfXXtP842bZV3/eaUzRde+CgC3C/YRTi5QBQXJsX6dj8L4m5+c7A9uPCsIxYizwn//g8nJ8WT; ShowMpin=1733348752122; isProfileV2=false; cto_bundle=HyAxVV9ua3JsMXAwdGtIaEpMSEpJT3NWJTJCQzJ2SFZaQyUyQnpZbCUyQjJ1VHA3eklBRmlyNGtZa29mNlM2aGs1bXUlMkZ4TGJmaVNrSDdkVklqNWFtaXNTJTJCVmtqcW9YZHozbkoyNWkzcXA2JTJCQU9HemVkNElsRlpDTm8zTFQlMkZtNDJiOVZpVGpqd3dSeVd1NUNBQSUyRjZkTG9TbFglMkZYajhzRXowYXAxclI4NnhqNHZBWlFBSEYzd3ROUnNGYjVMbExqWGV2NmNYMXN2T2RtVW92T0klMkZHVyUyRlE1SkppanV5SUdKV212bE51TGdXdGNwOENGZE0zNWE5dnRWa2NBJTJCdktSMXRRTDh3STV6QnEyQ1hYUTR3R0d1VFRKQ0kyRVNUdlcxc2hiemJWZk5XS2dTUVpOZmpNQWhSYyUzRA; api_key=ud748TlJ; redirect=j%3A%7B%22id%22%3Anull%2C%22appname%22%3A%22DozenDiamondsKosh%22%2C%22appiconpath%22%3A%22%22%2C%22redirecturl%22%3A%22https%3A%2F%2Fdozendiamonds.com%22%2C%22description%22%3A%22des%22%7D; _uetsid=65e204f0b22411efaffb0b5f8365d233; _uetvid=c64cf900abf511ef857d55b8ba24b8c6; _ga=GA1.2.1467372255.1732625754; _ga_CDX93S7LDP=GS1.1.1733309126.8.0.1733309128.58.0.0; _csrf=S27CwZuZ96MzZ7aoLZaKi43s; express.sid=s%3Ad11i1OEYWEnQBZV4dFmi0ikeyxc9myUt.A3IRwPywuhIQMHCy9wkwjnfWQ3lTNqcQ%2FjCqRKUlHvs; WZRK_S_W6Z-864-9R6Z=%7B%22p%22%3A4%2C%22s%22%3A1733309969%2C%22t%22%3A1733311276%7D",
             'X-UserType': 'USER',
             'X-SourceID': 'WEB',
             'X-ClientLocalIP':'CLIENT_LOCAL_IP',
             'X-ClientPublicIP':'CLIENT_PUBLIC_IP',
             'X-MACAddress':'MAC_ADDRESS'
        }

        const requestBody = {
           variety:variety,
           orderid:orderid,
        }

        const response = await fetch(url, {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(requestBody),
            maxBodyLength: Infinity
        });

        if (!response.ok) {
            throw new Error(`Error: ${response.statusText}`);
        }

        const data = await response.json();
        if (data?.message == "SUCCESS") {
            return res.status(200).send({data: data})
        } else {
            return errorResponse(res, 400, data?.message, data?.status)
        }
    } catch (error) {
        return errorResponse(res, 500, "Internal Server Error", {
            code: "SERVER_ERROR",
            description: "An unexpected error occurred on the server.",
            suggestion:
                "Please try again later or contact support if the issue persists.",
        });
    }
}


const angelOneOrderBook = async (req, res) => {
    try {
       
        const userID = req.params.id
        const accessToken = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "ANGELONE" }, raw: true });
        const token = accessToken?.broker_other_details?.jwtToken
        const apiKey = accessToken?.broker_api_credentials?.api_key;
        const url = 'https://apiconnect.angelone.in/rest/secure/angelbroking/order/v1/getOrderBook';
        const headers = {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
            'X-PrivateKey': `${apiKey}`,
            'Accept': 'application/json',
           "Cookie": "_gcl_au=1.1.996302322.1732625753; afUserId=b6f22e0d-45bb-42c7-a9ef-39fbd7f807ee-p; _tt_enable_cookie=1; _ttp=5Aw0Xj7SU5E7kuMxg5_JGuSvQ4O.tt.1; _fbp=fb.1.1732625755640.92371541380871170; _clck=qs9kj4%7C2%7Cfr7%7C0%7C1791; _gcl_gs=2.1.k1$i1732626568$u145810916; _gac_UA-1186489-17=1.1732626625.Cj0KCQiAgJa6BhCOARIsAMiL7V_ERD_4KCWdebyQF5eGl3eVQdH9ljSOwl7MCyZgqa0YKH-TOrtIozYaAp52EALw_wcB; _gcl_aw=GCL.1732626626.Cj0KCQiAgJa6BhCOARIsAMiL7V_ERD_4KCWdebyQF5eGl3eVQdH9ljSOwl7MCyZgqa0YKH-TOrtIozYaAp52EALw_wcB; WZRK_G=55a7f449757646ae874e373f8d3d9b15; rtab-aid=rtab-752a090c0aa74a49bcd3e84d23b83c88; TR-aid=4dbdcce6cb4e434db29f945bd4a59422; _gid=GA1.2.431697594.1733305487; AF_SYNC=1733305487592; prod_non_trade_access_token=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJhbmdlbCIsImV4cCI6MTczMzM5MTc1NSwiaWF0IjoxNzMzMzA1MzU1LCJ1c2VyRGF0YSI6eyJjb3VudHJ5X2NvZGUiOiIiLCJtb2Jfbm8iOiI5MzcwODA1ODQ1IiwidXNlcl9pZCI6IkFBQUE5MjE2NDUiLCJzb3VyY2UiOiIzIiwiYXBwX2lkIjoic3Bhcmstd2ViIiwiY3JlYXRlZF9hdCI6IjIwMjQtMTItMDRUMTU6MTI6MzUuNzY4NTI0ODQ3KzA1OjMwIiwiZGF0YUNlbnRlciI6IiJ9LCJ1c2VyX3R5cGUiOiJjbGllbnQiLCJ0b2tlbl90eXBlIjoibm9uX3RyYWRlX2FjY2Vzc190b2tlbiIsInNvdXJjZSI6IjMiLCJkZXZpY2VfaWQiOiI0NGQyZDA1OS1jOWEyLTQwN2YtOWY5My1kODFjMGY1MmFkOWQiLCJhY3QiOnt9LCJwcm9kdWN0cyI6eyJkZW1hdCI6eyJzdGF0dXMiOiJhY3RpdmUifSwibWYiOnsic3RhdHVzIjoiYWN0aXZlIn19fQ.KZpgCr0VU2mouL1644Hu-_aLjftMShMfC6AnqJkCJzc; prod_trade_access_token=eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX3R5cGUiOiJjbGllbnQiLCJ0b2tlbl90eXBlIjoidHJhZGVfYWNjZXNzX3Rva2VuIiwiZ21faWQiOjEwMiwic291cmNlIjoiMyIsImRldmljZV9pZCI6IjQ0ZDJkMDU5LWM5YTItNDA3Zi05ZjkzLWQ4MWMwZjUyYWQ5ZCIsImtpZCI6InRyYWRlX2tleV92MSIsIm9tbmVtYW5hZ2VyaWQiOjEwMiwicHJvZHVjdHMiOnsiZGVtYXQiOnsic3RhdHVzIjoiYWN0aXZlIn0sIm1mIjp7InN0YXR1cyI6ImFjdGl2ZSJ9fSwiaXNzIjoidHJhZGVfbG9naW5fc2VydmljZSIsInN1YiI6IkFBQUE5MjE2NDUiLCJleHAiOjE3MzMzOTE5NTIsIm5iZiI6MTczMzMwNTM3MiwiaWF0IjoxNzMzMzA1MzcyLCJqdGkiOiI1NGM2NmY2MS0zNGM1LTQ4N2YtYTQxOS04YTRlMGFkNmNhZTkiLCJUb2tlbiI6IiJ9.iDVUcI4KR5GlHhSic0QjaG22VUnNJvmuiz2fQAycpmrb771CsR_AX0-9RHpvfJMS5tetV0ZnCDAlPdLRaDv-emmfa7j0DJfg1R2n-sMU4kmt5b3987A-x_txW5yhffbZQiTOthkKKFFGVq1npQRRyG1ZRo9xUG7g8GoiuQ3whDI; ABUserCookie=eJzdVluP4koO/iujft4e5dqQfQNCQtJUpRNyrZdRruRWgYZASFb739eV7tGcoz2z0p7Ly0FCEJft+LM/2/WvJ3RKqjbHp6d/Piniglty8lKSn/7x5F3zC45pDvKV7RnrL+rKWRn4C16ZyDt8OcxC0MPuKk3z69U9NXkHyvlolomeVlZlGt5k8LgyrkbnyOnGeDGac+hvTOUrKJ1TETGlMqFZm2xAifoSU0JuOqEJyfDL48NQxYHGGfXpgZl0WvFo8vj9xuRTwR8dXeOig/EC/upE9G/ZzpRDAd+J7oFvowK9PhHMIqFL9iyjKR0sdcVbqs0b1VBlIW7TVjmTOThtbXtbGdVbAases53A5xgJs6+J6UfhegiFtoF4qlRclym99pngw5vgTDTbKHRaoillxvzVxoBqu0eu0SPV8ZDrATbAN3k3PEUSdg0O4hBfAZNVo4H5IAyPh9ukc9q0Ah+VqXzHGoqQxBkXYNVb0LFZjFwi9G3SKlwerlsWV0KVG+iOUeC0oaDVkeBPKa986M3FwPcsNGsCeTNqxHw0JCRn0CviwGZYOazbI2F5OvC1FWzHvWsPWIh6K4hkNPKNpWo10iMeUa2xwAZ8lJEItl3P4h1SqjRZgLl0nGvTkICfcwL/pwwwZuFH7SPROWfUqwqocxJEYH+FvDpltvMnhiUCH3FIWqPjlcL++krOx82F8z2Bnm57/kWSdrfnb/G+Lnp0KFGxeVl172YDhUtnZjp5ccmv5Z9KTeweZaDi35uaaiNj1eD+UmpCTKQz21Qoi0xXLiSQfhMX0X0hDjBQ+QMbVp0GUaCj2/TR1Jao4jikZnTvttRyUU/U4yOa1hS7ZklUsGH4gUZGfV4UIfdVbZXDVfLll/1ejl/fHPO4exhT+r5490KuzS5CsqnKF9fK+ytw6Kez7fC/CPR/JQWIUQLIAoKsSYgnsLvHgn+bwQv8R0/W2wHBcyoofErxbIdGRkynzWhbE/+TKLXNEdVskOrJ+wDJERQYqyuRVJxM6mbaB7aEAjSQ2oMi2DLYgI/+w7b7PjP6NvcVAR3YmdIn1O+jQC4JYPpVLDvzTnZ+ne2gWaBvAUMfhWwG/KyHOfDHU1YImEEcEJJn88GgWp3prUAOpsLmQAw5+GVeEl3p4kAuWE5nrCyuDvMRI+F/N0ab71YsRpG1pOVuZZiz8F65IqD/uVuAPAha/LcaOB3Bx3umN4yAPNaRgGkEueAm+M/DHJTYHIxc+2EdOClynRbpWoMpLonbsPd7n3N2bpCvlep7qSG9OrLe7spDlXJ2HeuC4HsdNu/0Vk1CYa/G9EwvyWLBb67Ot1XIPSvO7nwvTHSQ+7z3OdJt1FX7lu2dWL0/55QW8aLmVLM48o7QPV+RJzW0lxNRWS5Wz49v/SOQx7IoEmJXrtWXzeurpun+O9+dbccZdZ44J+Xh6YvjUj9VN1scStUAtv98Xv75dE+pT+E7xdovVhPN+s8+H/6qWRB/2n6PA1pNDsXowc4Sgb+xVZVQrSOhObcF2vyg5B+gIoenI+yO301FEdbthGEVw0qGdYpLtpKRuwIqHgWgIodrswHMPApMitx5rf+ailZ+kwyKvOXjhK13R79P0Zui5o9h7KJp1b+7GYpr66ZfdppnNSRaDAEedqPmPPNHbnAMzX1fP3duuR0yMzxN1eVovK1H9HreilWcxUf00NCmv2ZXV+lfVAmvC7O832+k5bJkJ/TO+owW4gsta0nfbzbYviWDuucWhdT1u7u1XDQbfx8VmvXcs+Wt5Tl4YkQ0MqAit1yKisjJisSGctuehjzbPtISjn4I3i4npvtDYF2y/OKOZ3aJBenhllzTS5V8mDLtfXXtP842bZV3/eaUzRde+CgC3C/YRTi5QBQXJsX6dj8L4m5+c7A9uPCsIxYizwn//g8nJ8WT; ShowMpin=1733348752122; isProfileV2=false; cto_bundle=HyAxVV9ua3JsMXAwdGtIaEpMSEpJT3NWJTJCQzJ2SFZaQyUyQnpZbCUyQjJ1VHA3eklBRmlyNGtZa29mNlM2aGs1bXUlMkZ4TGJmaVNrSDdkVklqNWFtaXNTJTJCVmtqcW9YZHozbkoyNWkzcXA2JTJCQU9HemVkNElsRlpDTm8zTFQlMkZtNDJiOVZpVGpqd3dSeVd1NUNBQSUyRjZkTG9TbFglMkZYajhzRXowYXAxclI4NnhqNHZBWlFBSEYzd3ROUnNGYjVMbExqWGV2NmNYMXN2T2RtVW92T0klMkZHVyUyRlE1SkppanV5SUdKV212bE51TGdXdGNwOENGZE0zNWE5dnRWa2NBJTJCdktSMXRRTDh3STV6QnEyQ1hYUTR3R0d1VFRKQ0kyRVNUdlcxc2hiemJWZk5XS2dTUVpOZmpNQWhSYyUzRA; api_key=ud748TlJ; redirect=j%3A%7B%22id%22%3Anull%2C%22appname%22%3A%22DozenDiamondsKosh%22%2C%22appiconpath%22%3A%22%22%2C%22redirecturl%22%3A%22https%3A%2F%2Fdozendiamonds.com%22%2C%22description%22%3A%22des%22%7D; _uetsid=65e204f0b22411efaffb0b5f8365d233; _uetvid=c64cf900abf511ef857d55b8ba24b8c6; _ga=GA1.2.1467372255.1732625754; _ga_CDX93S7LDP=GS1.1.1733309126.8.0.1733309128.58.0.0; _csrf=S27CwZuZ96MzZ7aoLZaKi43s; express.sid=s%3Ad11i1OEYWEnQBZV4dFmi0ikeyxc9myUt.A3IRwPywuhIQMHCy9wkwjnfWQ3lTNqcQ%2FjCqRKUlHvs; WZRK_S_W6Z-864-9R6Z=%7B%22p%22%3A4%2C%22s%22%3A1733309969%2C%22t%22%3A1733311276%7D",
             'X-UserType': 'USER',
             'X-SourceID': 'WEB',
             'X-ClientLocalIP':'CLIENT_LOCAL_IP',
             'X-ClientPublicIP':'CLIENT_PUBLIC_IP',
             'X-MACAddress':'MAC_ADDRESS'
        }


        const response = await fetch(url, {
            method: 'GET',
            headers: headers,
           
        });

        if (!response.ok) {
            throw new Error(`Error: ${response.statusText}`);
        }

        const data = await response.json();
        if (data?.message == "SUCCESS") {
            return res.status(200).send({data: data})
        } else {
            return errorResponse(res, 400, data?.message, data?.status)
        }
    } catch (error) {
        return errorResponse(res, 500, "Internal Server Error", {
            code: "SERVER_ERROR",
            description: "An unexpected error occurred on the server.",
            suggestion:
                "Please try again later or contact support if the issue persists.",
        });
    }
}


const getAngelOneTradeBook = async (req, res) => {
    try{
    const userID = req.params.id
    const accessToken = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "ANGELONE" }, raw: true });
    const token = accessToken?.broker_other_details?.jwtToken
    const apiKey = accessToken?.broker_api_credentials?.api_key;
    const url = 'https://apiconnect.angelone.in/rest/secure/angelbroking/order/v1/getTradeBook';
    const headers = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
        'X-PrivateKey': `${apiKey}`,
        'Accept': 'application/json',
       "Cookie": "_gcl_au=1.1.996302322.1732625753; afUserId=b6f22e0d-45bb-42c7-a9ef-39fbd7f807ee-p; _tt_enable_cookie=1; _ttp=5Aw0Xj7SU5E7kuMxg5_JGuSvQ4O.tt.1; _fbp=fb.1.1732625755640.92371541380871170; _clck=qs9kj4%7C2%7Cfr7%7C0%7C1791; _gcl_gs=2.1.k1$i1732626568$u145810916; _gac_UA-1186489-17=1.1732626625.Cj0KCQiAgJa6BhCOARIsAMiL7V_ERD_4KCWdebyQF5eGl3eVQdH9ljSOwl7MCyZgqa0YKH-TOrtIozYaAp52EALw_wcB; _gcl_aw=GCL.1732626626.Cj0KCQiAgJa6BhCOARIsAMiL7V_ERD_4KCWdebyQF5eGl3eVQdH9ljSOwl7MCyZgqa0YKH-TOrtIozYaAp52EALw_wcB; WZRK_G=55a7f449757646ae874e373f8d3d9b15; rtab-aid=rtab-752a090c0aa74a49bcd3e84d23b83c88; TR-aid=4dbdcce6cb4e434db29f945bd4a59422; _gid=GA1.2.431697594.1733305487; AF_SYNC=1733305487592; prod_non_trade_access_token=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJhbmdlbCIsImV4cCI6MTczMzM5MTc1NSwiaWF0IjoxNzMzMzA1MzU1LCJ1c2VyRGF0YSI6eyJjb3VudHJ5X2NvZGUiOiIiLCJtb2Jfbm8iOiI5MzcwODA1ODQ1IiwidXNlcl9pZCI6IkFBQUE5MjE2NDUiLCJzb3VyY2UiOiIzIiwiYXBwX2lkIjoic3Bhcmstd2ViIiwiY3JlYXRlZF9hdCI6IjIwMjQtMTItMDRUMTU6MTI6MzUuNzY4NTI0ODQ3KzA1OjMwIiwiZGF0YUNlbnRlciI6IiJ9LCJ1c2VyX3R5cGUiOiJjbGllbnQiLCJ0b2tlbl90eXBlIjoibm9uX3RyYWRlX2FjY2Vzc190b2tlbiIsInNvdXJjZSI6IjMiLCJkZXZpY2VfaWQiOiI0NGQyZDA1OS1jOWEyLTQwN2YtOWY5My1kODFjMGY1MmFkOWQiLCJhY3QiOnt9LCJwcm9kdWN0cyI6eyJkZW1hdCI6eyJzdGF0dXMiOiJhY3RpdmUifSwibWYiOnsic3RhdHVzIjoiYWN0aXZlIn19fQ.KZpgCr0VU2mouL1644Hu-_aLjftMShMfC6AnqJkCJzc; prod_trade_access_token=eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX3R5cGUiOiJjbGllbnQiLCJ0b2tlbl90eXBlIjoidHJhZGVfYWNjZXNzX3Rva2VuIiwiZ21faWQiOjEwMiwic291cmNlIjoiMyIsImRldmljZV9pZCI6IjQ0ZDJkMDU5LWM5YTItNDA3Zi05ZjkzLWQ4MWMwZjUyYWQ5ZCIsImtpZCI6InRyYWRlX2tleV92MSIsIm9tbmVtYW5hZ2VyaWQiOjEwMiwicHJvZHVjdHMiOnsiZGVtYXQiOnsic3RhdHVzIjoiYWN0aXZlIn0sIm1mIjp7InN0YXR1cyI6ImFjdGl2ZSJ9fSwiaXNzIjoidHJhZGVfbG9naW5fc2VydmljZSIsInN1YiI6IkFBQUE5MjE2NDUiLCJleHAiOjE3MzMzOTE5NTIsIm5iZiI6MTczMzMwNTM3MiwiaWF0IjoxNzMzMzA1MzcyLCJqdGkiOiI1NGM2NmY2MS0zNGM1LTQ4N2YtYTQxOS04YTRlMGFkNmNhZTkiLCJUb2tlbiI6IiJ9.iDVUcI4KR5GlHhSic0QjaG22VUnNJvmuiz2fQAycpmrb771CsR_AX0-9RHpvfJMS5tetV0ZnCDAlPdLRaDv-emmfa7j0DJfg1R2n-sMU4kmt5b3987A-x_txW5yhffbZQiTOthkKKFFGVq1npQRRyG1ZRo9xUG7g8GoiuQ3whDI; ABUserCookie=eJzdVluP4koO/iujft4e5dqQfQNCQtJUpRNyrZdRruRWgYZASFb739eV7tGcoz2z0p7Ly0FCEJft+LM/2/WvJ3RKqjbHp6d/Piniglty8lKSn/7x5F3zC45pDvKV7RnrL+rKWRn4C16ZyDt8OcxC0MPuKk3z69U9NXkHyvlolomeVlZlGt5k8LgyrkbnyOnGeDGac+hvTOUrKJ1TETGlMqFZm2xAifoSU0JuOqEJyfDL48NQxYHGGfXpgZl0WvFo8vj9xuRTwR8dXeOig/EC/upE9G/ZzpRDAd+J7oFvowK9PhHMIqFL9iyjKR0sdcVbqs0b1VBlIW7TVjmTOThtbXtbGdVbAases53A5xgJs6+J6UfhegiFtoF4qlRclym99pngw5vgTDTbKHRaoillxvzVxoBqu0eu0SPV8ZDrATbAN3k3PEUSdg0O4hBfAZNVo4H5IAyPh9ukc9q0Ah+VqXzHGoqQxBkXYNVb0LFZjFwi9G3SKlwerlsWV0KVG+iOUeC0oaDVkeBPKa986M3FwPcsNGsCeTNqxHw0JCRn0CviwGZYOazbI2F5OvC1FWzHvWsPWIh6K4hkNPKNpWo10iMeUa2xwAZ8lJEItl3P4h1SqjRZgLl0nGvTkICfcwL/pwwwZuFH7SPROWfUqwqocxJEYH+FvDpltvMnhiUCH3FIWqPjlcL++krOx82F8z2Bnm57/kWSdrfnb/G+Lnp0KFGxeVl172YDhUtnZjp5ccmv5Z9KTeweZaDi35uaaiNj1eD+UmpCTKQz21Qoi0xXLiSQfhMX0X0hDjBQ+QMbVp0GUaCj2/TR1Jao4jikZnTvttRyUU/U4yOa1hS7ZklUsGH4gUZGfV4UIfdVbZXDVfLll/1ejl/fHPO4exhT+r5490KuzS5CsqnKF9fK+ytw6Kez7fC/CPR/JQWIUQLIAoKsSYgnsLvHgn+bwQv8R0/W2wHBcyoofErxbIdGRkynzWhbE/+TKLXNEdVskOrJ+wDJERQYqyuRVJxM6mbaB7aEAjSQ2oMi2DLYgI/+w7b7PjP6NvcVAR3YmdIn1O+jQC4JYPpVLDvzTnZ+ne2gWaBvAUMfhWwG/KyHOfDHU1YImEEcEJJn88GgWp3prUAOpsLmQAw5+GVeEl3p4kAuWE5nrCyuDvMRI+F/N0ab71YsRpG1pOVuZZiz8F65IqD/uVuAPAha/LcaOB3Bx3umN4yAPNaRgGkEueAm+M/DHJTYHIxc+2EdOClynRbpWoMpLonbsPd7n3N2bpCvlep7qSG9OrLe7spDlXJ2HeuC4HsdNu/0Vk1CYa/G9EwvyWLBb67Ot1XIPSvO7nwvTHSQ+7z3OdJt1FX7lu2dWL0/55QW8aLmVLM48o7QPV+RJzW0lxNRWS5Wz49v/SOQx7IoEmJXrtWXzeurpun+O9+dbccZdZ44J+Xh6YvjUj9VN1scStUAtv98Xv75dE+pT+E7xdovVhPN+s8+H/6qWRB/2n6PA1pNDsXowc4Sgb+xVZVQrSOhObcF2vyg5B+gIoenI+yO301FEdbthGEVw0qGdYpLtpKRuwIqHgWgIodrswHMPApMitx5rf+ailZ+kwyKvOXjhK13R79P0Zui5o9h7KJp1b+7GYpr66ZfdppnNSRaDAEedqPmPPNHbnAMzX1fP3duuR0yMzxN1eVovK1H9HreilWcxUf00NCmv2ZXV+lfVAmvC7O832+k5bJkJ/TO+owW4gsta0nfbzbYviWDuucWhdT1u7u1XDQbfx8VmvXcs+Wt5Tl4YkQ0MqAit1yKisjJisSGctuehjzbPtISjn4I3i4npvtDYF2y/OKOZ3aJBenhllzTS5V8mDLtfXXtP842bZV3/eaUzRde+CgC3C/YRTi5QBQXJsX6dj8L4m5+c7A9uPCsIxYizwn//g8nJ8WT; ShowMpin=1733348752122; isProfileV2=false; cto_bundle=HyAxVV9ua3JsMXAwdGtIaEpMSEpJT3NWJTJCQzJ2SFZaQyUyQnpZbCUyQjJ1VHA3eklBRmlyNGtZa29mNlM2aGs1bXUlMkZ4TGJmaVNrSDdkVklqNWFtaXNTJTJCVmtqcW9YZHozbkoyNWkzcXA2JTJCQU9HemVkNElsRlpDTm8zTFQlMkZtNDJiOVZpVGpqd3dSeVd1NUNBQSUyRjZkTG9TbFglMkZYajhzRXowYXAxclI4NnhqNHZBWlFBSEYzd3ROUnNGYjVMbExqWGV2NmNYMXN2T2RtVW92T0klMkZHVyUyRlE1SkppanV5SUdKV212bE51TGdXdGNwOENGZE0zNWE5dnRWa2NBJTJCdktSMXRRTDh3STV6QnEyQ1hYUTR3R0d1VFRKQ0kyRVNUdlcxc2hiemJWZk5XS2dTUVpOZmpNQWhSYyUzRA; api_key=ud748TlJ; redirect=j%3A%7B%22id%22%3Anull%2C%22appname%22%3A%22DozenDiamondsKosh%22%2C%22appiconpath%22%3A%22%22%2C%22redirecturl%22%3A%22https%3A%2F%2Fdozendiamonds.com%22%2C%22description%22%3A%22des%22%7D; _uetsid=65e204f0b22411efaffb0b5f8365d233; _uetvid=c64cf900abf511ef857d55b8ba24b8c6; _ga=GA1.2.1467372255.1732625754; _ga_CDX93S7LDP=GS1.1.1733309126.8.0.1733309128.58.0.0; _csrf=S27CwZuZ96MzZ7aoLZaKi43s; express.sid=s%3Ad11i1OEYWEnQBZV4dFmi0ikeyxc9myUt.A3IRwPywuhIQMHCy9wkwjnfWQ3lTNqcQ%2FjCqRKUlHvs; WZRK_S_W6Z-864-9R6Z=%7B%22p%22%3A4%2C%22s%22%3A1733309969%2C%22t%22%3A1733311276%7D",
         'X-UserType': 'USER',
         'X-SourceID': 'WEB',
         'X-ClientLocalIP':'CLIENT_LOCAL_IP',
         'X-ClientPublicIP':'CLIENT_PUBLIC_IP',
         'X-MACAddress':'MAC_ADDRESS'
    }


    const response = await fetch(url, {
        method: 'GET',
        headers: headers,
       
    });

    if (!response.ok) {
        throw new Error(`Error: ${response.statusText}`);
    }

    const data = await response.json();
    if (data?.message == "SUCCESS") {
        return res.status(200).send({  data: data });
    } else {
        return errorResponse(res, 400, data?.message, data?.status)
    }

}catch (error) {
    return errorResponse(res, 500, "Internal Server Error", {
        code: "SERVER_ERROR",
        description: "An unexpected error occurred on the server.",
        suggestion:
            "Please try again later or contact support if the issue persists.",
    });
 }
}

const getAngelOneLTPData = async (req, res) => {
    try{
        const userID = req.params.id
        const { exchange ,tradingsymbol,symboltoken} = req.body
        const accessToken = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "ANGELONE" }, raw: true });
        const token = accessToken?.broker_other_details?.jwtToken
        const apiKey = accessToken?.broker_api_credentials?.api_key;
        const url = 'https://apiconnect.angelone.in/rest/secure/angelbroking/order/v1/getLtpData';
        const headers = {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
            'X-PrivateKey': `${apiKey}`,
            'Accept': 'application/json',
           "Cookie": "_gcl_au=1.1.996302322.1732625753; afUserId=b6f22e0d-45bb-42c7-a9ef-39fbd7f807ee-p; _tt_enable_cookie=1; _ttp=5Aw0Xj7SU5E7kuMxg5_JGuSvQ4O.tt.1; _fbp=fb.1.1732625755640.92371541380871170; _clck=qs9kj4%7C2%7Cfr7%7C0%7C1791; _gcl_gs=2.1.k1$i1732626568$u145810916; _gac_UA-1186489-17=1.1732626625.Cj0KCQiAgJa6BhCOARIsAMiL7V_ERD_4KCWdebyQF5eGl3eVQdH9ljSOwl7MCyZgqa0YKH-TOrtIozYaAp52EALw_wcB; _gcl_aw=GCL.1732626626.Cj0KCQiAgJa6BhCOARIsAMiL7V_ERD_4KCWdebyQF5eGl3eVQdH9ljSOwl7MCyZgqa0YKH-TOrtIozYaAp52EALw_wcB; WZRK_G=55a7f449757646ae874e373f8d3d9b15; rtab-aid=rtab-752a090c0aa74a49bcd3e84d23b83c88; TR-aid=4dbdcce6cb4e434db29f945bd4a59422; _gid=GA1.2.431697594.1733305487; AF_SYNC=1733305487592; prod_non_trade_access_token=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJhbmdlbCIsImV4cCI6MTczMzM5MTc1NSwiaWF0IjoxNzMzMzA1MzU1LCJ1c2VyRGF0YSI6eyJjb3VudHJ5X2NvZGUiOiIiLCJtb2Jfbm8iOiI5MzcwODA1ODQ1IiwidXNlcl9pZCI6IkFBQUE5MjE2NDUiLCJzb3VyY2UiOiIzIiwiYXBwX2lkIjoic3Bhcmstd2ViIiwiY3JlYXRlZF9hdCI6IjIwMjQtMTItMDRUMTU6MTI6MzUuNzY4NTI0ODQ3KzA1OjMwIiwiZGF0YUNlbnRlciI6IiJ9LCJ1c2VyX3R5cGUiOiJjbGllbnQiLCJ0b2tlbl90eXBlIjoibm9uX3RyYWRlX2FjY2Vzc190b2tlbiIsInNvdXJjZSI6IjMiLCJkZXZpY2VfaWQiOiI0NGQyZDA1OS1jOWEyLTQwN2YtOWY5My1kODFjMGY1MmFkOWQiLCJhY3QiOnt9LCJwcm9kdWN0cyI6eyJkZW1hdCI6eyJzdGF0dXMiOiJhY3RpdmUifSwibWYiOnsic3RhdHVzIjoiYWN0aXZlIn19fQ.KZpgCr0VU2mouL1644Hu-_aLjftMShMfC6AnqJkCJzc; prod_trade_access_token=eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX3R5cGUiOiJjbGllbnQiLCJ0b2tlbl90eXBlIjoidHJhZGVfYWNjZXNzX3Rva2VuIiwiZ21faWQiOjEwMiwic291cmNlIjoiMyIsImRldmljZV9pZCI6IjQ0ZDJkMDU5LWM5YTItNDA3Zi05ZjkzLWQ4MWMwZjUyYWQ5ZCIsImtpZCI6InRyYWRlX2tleV92MSIsIm9tbmVtYW5hZ2VyaWQiOjEwMiwicHJvZHVjdHMiOnsiZGVtYXQiOnsic3RhdHVzIjoiYWN0aXZlIn0sIm1mIjp7InN0YXR1cyI6ImFjdGl2ZSJ9fSwiaXNzIjoidHJhZGVfbG9naW5fc2VydmljZSIsInN1YiI6IkFBQUE5MjE2NDUiLCJleHAiOjE3MzMzOTE5NTIsIm5iZiI6MTczMzMwNTM3MiwiaWF0IjoxNzMzMzA1MzcyLCJqdGkiOiI1NGM2NmY2MS0zNGM1LTQ4N2YtYTQxOS04YTRlMGFkNmNhZTkiLCJUb2tlbiI6IiJ9.iDVUcI4KR5GlHhSic0QjaG22VUnNJvmuiz2fQAycpmrb771CsR_AX0-9RHpvfJMS5tetV0ZnCDAlPdLRaDv-emmfa7j0DJfg1R2n-sMU4kmt5b3987A-x_txW5yhffbZQiTOthkKKFFGVq1npQRRyG1ZRo9xUG7g8GoiuQ3whDI; ABUserCookie=eJzdVluP4koO/iujft4e5dqQfQNCQtJUpRNyrZdRruRWgYZASFb739eV7tGcoz2z0p7Ly0FCEJft+LM/2/WvJ3RKqjbHp6d/Piniglty8lKSn/7x5F3zC45pDvKV7RnrL+rKWRn4C16ZyDt8OcxC0MPuKk3z69U9NXkHyvlolomeVlZlGt5k8LgyrkbnyOnGeDGac+hvTOUrKJ1TETGlMqFZm2xAifoSU0JuOqEJyfDL48NQxYHGGfXpgZl0WvFo8vj9xuRTwR8dXeOig/EC/upE9G/ZzpRDAd+J7oFvowK9PhHMIqFL9iyjKR0sdcVbqs0b1VBlIW7TVjmTOThtbXtbGdVbAases53A5xgJs6+J6UfhegiFtoF4qlRclym99pngw5vgTDTbKHRaoillxvzVxoBqu0eu0SPV8ZDrATbAN3k3PEUSdg0O4hBfAZNVo4H5IAyPh9ukc9q0Ah+VqXzHGoqQxBkXYNVb0LFZjFwi9G3SKlwerlsWV0KVG+iOUeC0oaDVkeBPKa986M3FwPcsNGsCeTNqxHw0JCRn0CviwGZYOazbI2F5OvC1FWzHvWsPWIh6K4hkNPKNpWo10iMeUa2xwAZ8lJEItl3P4h1SqjRZgLl0nGvTkICfcwL/pwwwZuFH7SPROWfUqwqocxJEYH+FvDpltvMnhiUCH3FIWqPjlcL++krOx82F8z2Bnm57/kWSdrfnb/G+Lnp0KFGxeVl172YDhUtnZjp5ccmv5Z9KTeweZaDi35uaaiNj1eD+UmpCTKQz21Qoi0xXLiSQfhMX0X0hDjBQ+QMbVp0GUaCj2/TR1Jao4jikZnTvttRyUU/U4yOa1hS7ZklUsGH4gUZGfV4UIfdVbZXDVfLll/1ejl/fHPO4exhT+r5490KuzS5CsqnKF9fK+ytw6Kez7fC/CPR/JQWIUQLIAoKsSYgnsLvHgn+bwQv8R0/W2wHBcyoofErxbIdGRkynzWhbE/+TKLXNEdVskOrJ+wDJERQYqyuRVJxM6mbaB7aEAjSQ2oMi2DLYgI/+w7b7PjP6NvcVAR3YmdIn1O+jQC4JYPpVLDvzTnZ+ne2gWaBvAUMfhWwG/KyHOfDHU1YImEEcEJJn88GgWp3prUAOpsLmQAw5+GVeEl3p4kAuWE5nrCyuDvMRI+F/N0ab71YsRpG1pOVuZZiz8F65IqD/uVuAPAha/LcaOB3Bx3umN4yAPNaRgGkEueAm+M/DHJTYHIxc+2EdOClynRbpWoMpLonbsPd7n3N2bpCvlep7qSG9OrLe7spDlXJ2HeuC4HsdNu/0Vk1CYa/G9EwvyWLBb67Ot1XIPSvO7nwvTHSQ+7z3OdJt1FX7lu2dWL0/55QW8aLmVLM48o7QPV+RJzW0lxNRWS5Wz49v/SOQx7IoEmJXrtWXzeurpun+O9+dbccZdZ44J+Xh6YvjUj9VN1scStUAtv98Xv75dE+pT+E7xdovVhPN+s8+H/6qWRB/2n6PA1pNDsXowc4Sgb+xVZVQrSOhObcF2vyg5B+gIoenI+yO301FEdbthGEVw0qGdYpLtpKRuwIqHgWgIodrswHMPApMitx5rf+ailZ+kwyKvOXjhK13R79P0Zui5o9h7KJp1b+7GYpr66ZfdppnNSRaDAEedqPmPPNHbnAMzX1fP3duuR0yMzxN1eVovK1H9HreilWcxUf00NCmv2ZXV+lfVAmvC7O832+k5bJkJ/TO+owW4gsta0nfbzbYviWDuucWhdT1u7u1XDQbfx8VmvXcs+Wt5Tl4YkQ0MqAit1yKisjJisSGctuehjzbPtISjn4I3i4npvtDYF2y/OKOZ3aJBenhllzTS5V8mDLtfXXtP842bZV3/eaUzRde+CgC3C/YRTi5QBQXJsX6dj8L4m5+c7A9uPCsIxYizwn//g8nJ8WT; ShowMpin=1733348752122; isProfileV2=false; cto_bundle=HyAxVV9ua3JsMXAwdGtIaEpMSEpJT3NWJTJCQzJ2SFZaQyUyQnpZbCUyQjJ1VHA3eklBRmlyNGtZa29mNlM2aGs1bXUlMkZ4TGJmaVNrSDdkVklqNWFtaXNTJTJCVmtqcW9YZHozbkoyNWkzcXA2JTJCQU9HemVkNElsRlpDTm8zTFQlMkZtNDJiOVZpVGpqd3dSeVd1NUNBQSUyRjZkTG9TbFglMkZYajhzRXowYXAxclI4NnhqNHZBWlFBSEYzd3ROUnNGYjVMbExqWGV2NmNYMXN2T2RtVW92T0klMkZHVyUyRlE1SkppanV5SUdKV212bE51TGdXdGNwOENGZE0zNWE5dnRWa2NBJTJCdktSMXRRTDh3STV6QnEyQ1hYUTR3R0d1VFRKQ0kyRVNUdlcxc2hiemJWZk5XS2dTUVpOZmpNQWhSYyUzRA; api_key=ud748TlJ; redirect=j%3A%7B%22id%22%3Anull%2C%22appname%22%3A%22DozenDiamondsKosh%22%2C%22appiconpath%22%3A%22%22%2C%22redirecturl%22%3A%22https%3A%2F%2Fdozendiamonds.com%22%2C%22description%22%3A%22des%22%7D; _uetsid=65e204f0b22411efaffb0b5f8365d233; _uetvid=c64cf900abf511ef857d55b8ba24b8c6; _ga=GA1.2.1467372255.1732625754; _ga_CDX93S7LDP=GS1.1.1733309126.8.0.1733309128.58.0.0; _csrf=S27CwZuZ96MzZ7aoLZaKi43s; express.sid=s%3Ad11i1OEYWEnQBZV4dFmi0ikeyxc9myUt.A3IRwPywuhIQMHCy9wkwjnfWQ3lTNqcQ%2FjCqRKUlHvs; WZRK_S_W6Z-864-9R6Z=%7B%22p%22%3A4%2C%22s%22%3A1733309969%2C%22t%22%3A1733311276%7D",
             'X-UserType': 'USER',
             'X-SourceID': 'WEB',
             'X-ClientLocalIP':'CLIENT_LOCAL_IP',
             'X-ClientPublicIP':'CLIENT_PUBLIC_IP',
             'X-MACAddress':'MAC_ADDRESS'
        }
    

        const requestBody = {
            exchange:exchange,
            tradingsymbol:tradingsymbol,
            symboltoken:symboltoken
        }
    
        const response = await fetch(url, {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(requestBody),
            maxBodyLength: Infinity
        });
    
        if (!response.ok) {
            throw new Error(`Error: ${response.statusText}`);
        }
    
        const data = await response.json();
        if (data?.message == "SUCCESS") {
            return successResponse(res, 200, "Success", data)
        } else {
            return errorResponse(res, 400, data?.message, data?.status)
        }
    
    }catch (error) {
        return errorResponse(res, 500, "Internal Server Error", {
            code: "SERVER_ERROR",
            description: "An unexpected error occurred on the server.",
            suggestion:
                "Please try again later or contact support if the issue persists.",
        });
     }
    }

const getAngelOneIndividualOrderStatus = async (req, res) => {
        try{
            const userID = req.params.id
            const { uniqueorderid } = req.body
            const accessToken = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "ANGELONE" }, raw: true });
            const token = accessToken?.broker_other_details?.jwtToken
            const apiKey = accessToken?.broker_api_credentials?.api_key;
            const url = `https://apiconnect.angelone.in/rest/secure/angelbroking/order/v1/details/${uniqueorderid}`;
            const headers = {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`,
                'X-PrivateKey': `${apiKey}`,
                'Accept': 'application/json',
               "Cookie": "_gcl_au=1.1.996302322.1732625753; afUserId=b6f22e0d-45bb-42c7-a9ef-39fbd7f807ee-p; _tt_enable_cookie=1; _ttp=5Aw0Xj7SU5E7kuMxg5_JGuSvQ4O.tt.1; _fbp=fb.1.1732625755640.92371541380871170; _clck=qs9kj4%7C2%7Cfr7%7C0%7C1791; _gcl_gs=2.1.k1$i1732626568$u145810916; _gac_UA-1186489-17=1.1732626625.Cj0KCQiAgJa6BhCOARIsAMiL7V_ERD_4KCWdebyQF5eGl3eVQdH9ljSOwl7MCyZgqa0YKH-TOrtIozYaAp52EALw_wcB; _gcl_aw=GCL.1732626626.Cj0KCQiAgJa6BhCOARIsAMiL7V_ERD_4KCWdebyQF5eGl3eVQdH9ljSOwl7MCyZgqa0YKH-TOrtIozYaAp52EALw_wcB; WZRK_G=55a7f449757646ae874e373f8d3d9b15; rtab-aid=rtab-752a090c0aa74a49bcd3e84d23b83c88; TR-aid=4dbdcce6cb4e434db29f945bd4a59422; _gid=GA1.2.431697594.1733305487; AF_SYNC=1733305487592; prod_non_trade_access_token=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJhbmdlbCIsImV4cCI6MTczMzM5MTc1NSwiaWF0IjoxNzMzMzA1MzU1LCJ1c2VyRGF0YSI6eyJjb3VudHJ5X2NvZGUiOiIiLCJtb2Jfbm8iOiI5MzcwODA1ODQ1IiwidXNlcl9pZCI6IkFBQUE5MjE2NDUiLCJzb3VyY2UiOiIzIiwiYXBwX2lkIjoic3Bhcmstd2ViIiwiY3JlYXRlZF9hdCI6IjIwMjQtMTItMDRUMTU6MTI6MzUuNzY4NTI0ODQ3KzA1OjMwIiwiZGF0YUNlbnRlciI6IiJ9LCJ1c2VyX3R5cGUiOiJjbGllbnQiLCJ0b2tlbl90eXBlIjoibm9uX3RyYWRlX2FjY2Vzc190b2tlbiIsInNvdXJjZSI6IjMiLCJkZXZpY2VfaWQiOiI0NGQyZDA1OS1jOWEyLTQwN2YtOWY5My1kODFjMGY1MmFkOWQiLCJhY3QiOnt9LCJwcm9kdWN0cyI6eyJkZW1hdCI6eyJzdGF0dXMiOiJhY3RpdmUifSwibWYiOnsic3RhdHVzIjoiYWN0aXZlIn19fQ.KZpgCr0VU2mouL1644Hu-_aLjftMShMfC6AnqJkCJzc; prod_trade_access_token=eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX3R5cGUiOiJjbGllbnQiLCJ0b2tlbl90eXBlIjoidHJhZGVfYWNjZXNzX3Rva2VuIiwiZ21faWQiOjEwMiwic291cmNlIjoiMyIsImRldmljZV9pZCI6IjQ0ZDJkMDU5LWM5YTItNDA3Zi05ZjkzLWQ4MWMwZjUyYWQ5ZCIsImtpZCI6InRyYWRlX2tleV92MSIsIm9tbmVtYW5hZ2VyaWQiOjEwMiwicHJvZHVjdHMiOnsiZGVtYXQiOnsic3RhdHVzIjoiYWN0aXZlIn0sIm1mIjp7InN0YXR1cyI6ImFjdGl2ZSJ9fSwiaXNzIjoidHJhZGVfbG9naW5fc2VydmljZSIsInN1YiI6IkFBQUE5MjE2NDUiLCJleHAiOjE3MzMzOTE5NTIsIm5iZiI6MTczMzMwNTM3MiwiaWF0IjoxNzMzMzA1MzcyLCJqdGkiOiI1NGM2NmY2MS0zNGM1LTQ4N2YtYTQxOS04YTRlMGFkNmNhZTkiLCJUb2tlbiI6IiJ9.iDVUcI4KR5GlHhSic0QjaG22VUnNJvmuiz2fQAycpmrb771CsR_AX0-9RHpvfJMS5tetV0ZnCDAlPdLRaDv-emmfa7j0DJfg1R2n-sMU4kmt5b3987A-x_txW5yhffbZQiTOthkKKFFGVq1npQRRyG1ZRo9xUG7g8GoiuQ3whDI; ABUserCookie=eJzdVluP4koO/iujft4e5dqQfQNCQtJUpRNyrZdRruRWgYZASFb739eV7tGcoz2z0p7Ly0FCEJft+LM/2/WvJ3RKqjbHp6d/Piniglty8lKSn/7x5F3zC45pDvKV7RnrL+rKWRn4C16ZyDt8OcxC0MPuKk3z69U9NXkHyvlolomeVlZlGt5k8LgyrkbnyOnGeDGac+hvTOUrKJ1TETGlMqFZm2xAifoSU0JuOqEJyfDL48NQxYHGGfXpgZl0WvFo8vj9xuRTwR8dXeOig/EC/upE9G/ZzpRDAd+J7oFvowK9PhHMIqFL9iyjKR0sdcVbqs0b1VBlIW7TVjmTOThtbXtbGdVbAases53A5xgJs6+J6UfhegiFtoF4qlRclym99pngw5vgTDTbKHRaoillxvzVxoBqu0eu0SPV8ZDrATbAN3k3PEUSdg0O4hBfAZNVo4H5IAyPh9ukc9q0Ah+VqXzHGoqQxBkXYNVb0LFZjFwi9G3SKlwerlsWV0KVG+iOUeC0oaDVkeBPKa986M3FwPcsNGsCeTNqxHw0JCRn0CviwGZYOazbI2F5OvC1FWzHvWsPWIh6K4hkNPKNpWo10iMeUa2xwAZ8lJEItl3P4h1SqjRZgLl0nGvTkICfcwL/pwwwZuFH7SPROWfUqwqocxJEYH+FvDpltvMnhiUCH3FIWqPjlcL++krOx82F8z2Bnm57/kWSdrfnb/G+Lnp0KFGxeVl172YDhUtnZjp5ccmv5Z9KTeweZaDi35uaaiNj1eD+UmpCTKQz21Qoi0xXLiSQfhMX0X0hDjBQ+QMbVp0GUaCj2/TR1Jao4jikZnTvttRyUU/U4yOa1hS7ZklUsGH4gUZGfV4UIfdVbZXDVfLll/1ejl/fHPO4exhT+r5490KuzS5CsqnKF9fK+ytw6Kez7fC/CPR/JQWIUQLIAoKsSYgnsLvHgn+bwQv8R0/W2wHBcyoofErxbIdGRkynzWhbE/+TKLXNEdVskOrJ+wDJERQYqyuRVJxM6mbaB7aEAjSQ2oMi2DLYgI/+w7b7PjP6NvcVAR3YmdIn1O+jQC4JYPpVLDvzTnZ+ne2gWaBvAUMfhWwG/KyHOfDHU1YImEEcEJJn88GgWp3prUAOpsLmQAw5+GVeEl3p4kAuWE5nrCyuDvMRI+F/N0ab71YsRpG1pOVuZZiz8F65IqD/uVuAPAha/LcaOB3Bx3umN4yAPNaRgGkEueAm+M/DHJTYHIxc+2EdOClynRbpWoMpLonbsPd7n3N2bpCvlep7qSG9OrLe7spDlXJ2HeuC4HsdNu/0Vk1CYa/G9EwvyWLBb67Ot1XIPSvO7nwvTHSQ+7z3OdJt1FX7lu2dWL0/55QW8aLmVLM48o7QPV+RJzW0lxNRWS5Wz49v/SOQx7IoEmJXrtWXzeurpun+O9+dbccZdZ44J+Xh6YvjUj9VN1scStUAtv98Xv75dE+pT+E7xdovVhPN+s8+H/6qWRB/2n6PA1pNDsXowc4Sgb+xVZVQrSOhObcF2vyg5B+gIoenI+yO301FEdbthGEVw0qGdYpLtpKRuwIqHgWgIodrswHMPApMitx5rf+ailZ+kwyKvOXjhK13R79P0Zui5o9h7KJp1b+7GYpr66ZfdppnNSRaDAEedqPmPPNHbnAMzX1fP3duuR0yMzxN1eVovK1H9HreilWcxUf00NCmv2ZXV+lfVAmvC7O832+k5bJkJ/TO+owW4gsta0nfbzbYviWDuucWhdT1u7u1XDQbfx8VmvXcs+Wt5Tl4YkQ0MqAit1yKisjJisSGctuehjzbPtISjn4I3i4npvtDYF2y/OKOZ3aJBenhllzTS5V8mDLtfXXtP842bZV3/eaUzRde+CgC3C/YRTi5QBQXJsX6dj8L4m5+c7A9uPCsIxYizwn//g8nJ8WT; ShowMpin=1733348752122; isProfileV2=false; cto_bundle=HyAxVV9ua3JsMXAwdGtIaEpMSEpJT3NWJTJCQzJ2SFZaQyUyQnpZbCUyQjJ1VHA3eklBRmlyNGtZa29mNlM2aGs1bXUlMkZ4TGJmaVNrSDdkVklqNWFtaXNTJTJCVmtqcW9YZHozbkoyNWkzcXA2JTJCQU9HemVkNElsRlpDTm8zTFQlMkZtNDJiOVZpVGpqd3dSeVd1NUNBQSUyRjZkTG9TbFglMkZYajhzRXowYXAxclI4NnhqNHZBWlFBSEYzd3ROUnNGYjVMbExqWGV2NmNYMXN2T2RtVW92T0klMkZHVyUyRlE1SkppanV5SUdKV212bE51TGdXdGNwOENGZE0zNWE5dnRWa2NBJTJCdktSMXRRTDh3STV6QnEyQ1hYUTR3R0d1VFRKQ0kyRVNUdlcxc2hiemJWZk5XS2dTUVpOZmpNQWhSYyUzRA; api_key=ud748TlJ; redirect=j%3A%7B%22id%22%3Anull%2C%22appname%22%3A%22DozenDiamondsKosh%22%2C%22appiconpath%22%3A%22%22%2C%22redirecturl%22%3A%22https%3A%2F%2Fdozendiamonds.com%22%2C%22description%22%3A%22des%22%7D; _uetsid=65e204f0b22411efaffb0b5f8365d233; _uetvid=c64cf900abf511ef857d55b8ba24b8c6; _ga=GA1.2.1467372255.1732625754; _ga_CDX93S7LDP=GS1.1.1733309126.8.0.1733309128.58.0.0; _csrf=S27CwZuZ96MzZ7aoLZaKi43s; express.sid=s%3Ad11i1OEYWEnQBZV4dFmi0ikeyxc9myUt.A3IRwPywuhIQMHCy9wkwjnfWQ3lTNqcQ%2FjCqRKUlHvs; WZRK_S_W6Z-864-9R6Z=%7B%22p%22%3A4%2C%22s%22%3A1733309969%2C%22t%22%3A1733311276%7D",
                 'X-UserType': 'USER',
                 'X-SourceID': 'WEB',
                 'X-ClientLocalIP':'CLIENT_LOCAL_IP',
                 'X-ClientPublicIP':'CLIENT_PUBLIC_IP',
                 'X-MACAddress':'MAC_ADDRESS'
            }
        
    
           
        
            const response = await fetch(url, {
                method: 'GET',
                headers: headers
            });
        
            if (!response.ok) {
                throw new Error(`Error: ${response.statusText}`);
            }
        
            const data = await response.json();
            if (data?.message == "SUCCESS") {
                return successResponse(res, 200, "Success", data)
            } else {
                return errorResponse(res, 400, data?.message, data?.status)
            }
        
        }catch (error) {
            return errorResponse(res, 500, "Internal Server Error", {
                code: "SERVER_ERROR",
                description: "An unexpected error occurred on the server.",
                suggestion:
                    "Please try again later or contact support if the issue persists.",
            });
         }
        }


const getAngelOneLiveMarketData = async (req, res) => {
            try{
                const userID = req.params.id
                const {mode,exchangeTokens} = req.body
                
                const accessToken = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "ANGELONE" }, raw: true });
                const token = accessToken?.broker_other_details?.jwtToken
                const apiKey = accessToken?.broker_api_credentials?.api_key;
               console.log("token",token,apiKey);
                const url = 'https://apiconnect.angelone.in/rest/secure/angelbroking/market/v1/quote/';
                const headers = {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`,
                    'X-PrivateKey': `${apiKey}`,
                     'Accept': 'application/json, application/json',
                    "Cookie": "_gcl_au=1.1.996302322.1732625753; afUserId=b6f22e0d-45bb-42c7-a9ef-39fbd7f807ee-p; _tt_enable_cookie=1; _ttp=5Aw0Xj7SU5E7kuMxg5_JGuSvQ4O.tt.1; _fbp=fb.1.1732625755640.92371541380871170; _clck=qs9kj4%7C2%7Cfr7%7C0%7C1791; _gcl_gs=2.1.k1$i1732626568$u145810916; _gac_UA-1186489-17=1.1732626625.Cj0KCQiAgJa6BhCOARIsAMiL7V_ERD_4KCWdebyQF5eGl3eVQdH9ljSOwl7MCyZgqa0YKH-TOrtIozYaAp52EALw_wcB; _gcl_aw=GCL.1732626626.Cj0KCQiAgJa6BhCOARIsAMiL7V_ERD_4KCWdebyQF5eGl3eVQdH9ljSOwl7MCyZgqa0YKH-TOrtIozYaAp52EALw_wcB; WZRK_G=55a7f449757646ae874e373f8d3d9b15; rtab-aid=rtab-752a090c0aa74a49bcd3e84d23b83c88; TR-aid=4dbdcce6cb4e434db29f945bd4a59422; _gid=GA1.2.431697594.1733305487; AF_SYNC=1733305487592; prod_non_trade_access_token=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJhbmdlbCIsImV4cCI6MTczMzM5MTc1NSwiaWF0IjoxNzMzMzA1MzU1LCJ1c2VyRGF0YSI6eyJjb3VudHJ5X2NvZGUiOiIiLCJtb2Jfbm8iOiI5MzcwODA1ODQ1IiwidXNlcl9pZCI6IkFBQUE5MjE2NDUiLCJzb3VyY2UiOiIzIiwiYXBwX2lkIjoic3Bhcmstd2ViIiwiY3JlYXRlZF9hdCI6IjIwMjQtMTItMDRUMTU6MTI6MzUuNzY4NTI0ODQ3KzA1OjMwIiwiZGF0YUNlbnRlciI6IiJ9LCJ1c2VyX3R5cGUiOiJjbGllbnQiLCJ0b2tlbl90eXBlIjoibm9uX3RyYWRlX2FjY2Vzc190b2tlbiIsInNvdXJjZSI6IjMiLCJkZXZpY2VfaWQiOiI0NGQyZDA1OS1jOWEyLTQwN2YtOWY5My1kODFjMGY1MmFkOWQiLCJhY3QiOnt9LCJwcm9kdWN0cyI6eyJkZW1hdCI6eyJzdGF0dXMiOiJhY3RpdmUifSwibWYiOnsic3RhdHVzIjoiYWN0aXZlIn19fQ.KZpgCr0VU2mouL1644Hu-_aLjftMShMfC6AnqJkCJzc; prod_trade_access_token=eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX3R5cGUiOiJjbGllbnQiLCJ0b2tlbl90eXBlIjoidHJhZGVfYWNjZXNzX3Rva2VuIiwiZ21faWQiOjEwMiwic291cmNlIjoiMyIsImRldmljZV9pZCI6IjQ0ZDJkMDU5LWM5YTItNDA3Zi05ZjkzLWQ4MWMwZjUyYWQ5ZCIsImtpZCI6InRyYWRlX2tleV92MSIsIm9tbmVtYW5hZ2VyaWQiOjEwMiwicHJvZHVjdHMiOnsiZGVtYXQiOnsic3RhdHVzIjoiYWN0aXZlIn0sIm1mIjp7InN0YXR1cyI6ImFjdGl2ZSJ9fSwiaXNzIjoidHJhZGVfbG9naW5fc2VydmljZSIsInN1YiI6IkFBQUE5MjE2NDUiLCJleHAiOjE3MzMzOTE5NTIsIm5iZiI6MTczMzMwNTM3MiwiaWF0IjoxNzMzMzA1MzcyLCJqdGkiOiI1NGM2NmY2MS0zNGM1LTQ4N2YtYTQxOS04YTRlMGFkNmNhZTkiLCJUb2tlbiI6IiJ9.iDVUcI4KR5GlHhSic0QjaG22VUnNJvmuiz2fQAycpmrb771CsR_AX0-9RHpvfJMS5tetV0ZnCDAlPdLRaDv-emmfa7j0DJfg1R2n-sMU4kmt5b3987A-x_txW5yhffbZQiTOthkKKFFGVq1npQRRyG1ZRo9xUG7g8GoiuQ3whDI; ABUserCookie=eJzdVluP4koO/iujft4e5dqQfQNCQtJUpRNyrZdRruRWgYZASFb739eV7tGcoz2z0p7Ly0FCEJft+LM/2/WvJ3RKqjbHp6d/Piniglty8lKSn/7x5F3zC45pDvKV7RnrL+rKWRn4C16ZyDt8OcxC0MPuKk3z69U9NXkHyvlolomeVlZlGt5k8LgyrkbnyOnGeDGac+hvTOUrKJ1TETGlMqFZm2xAifoSU0JuOqEJyfDL48NQxYHGGfXpgZl0WvFo8vj9xuRTwR8dXeOig/EC/upE9G/ZzpRDAd+J7oFvowK9PhHMIqFL9iyjKR0sdcVbqs0b1VBlIW7TVjmTOThtbXtbGdVbAases53A5xgJs6+J6UfhegiFtoF4qlRclym99pngw5vgTDTbKHRaoillxvzVxoBqu0eu0SPV8ZDrATbAN3k3PEUSdg0O4hBfAZNVo4H5IAyPh9ukc9q0Ah+VqXzHGoqQxBkXYNVb0LFZjFwi9G3SKlwerlsWV0KVG+iOUeC0oaDVkeBPKa986M3FwPcsNGsCeTNqxHw0JCRn0CviwGZYOazbI2F5OvC1FWzHvWsPWIh6K4hkNPKNpWo10iMeUa2xwAZ8lJEItl3P4h1SqjRZgLl0nGvTkICfcwL/pwwwZuFH7SPROWfUqwqocxJEYH+FvDpltvMnhiUCH3FIWqPjlcL++krOx82F8z2Bnm57/kWSdrfnb/G+Lnp0KFGxeVl172YDhUtnZjp5ccmv5Z9KTeweZaDi35uaaiNj1eD+UmpCTKQz21Qoi0xXLiSQfhMX0X0hDjBQ+QMbVp0GUaCj2/TR1Jao4jikZnTvttRyUU/U4yOa1hS7ZklUsGH4gUZGfV4UIfdVbZXDVfLll/1ejl/fHPO4exhT+r5490KuzS5CsqnKF9fK+ytw6Kez7fC/CPR/JQWIUQLIAoKsSYgnsLvHgn+bwQv8R0/W2wHBcyoofErxbIdGRkynzWhbE/+TKLXNEdVskOrJ+wDJERQYqyuRVJxM6mbaB7aEAjSQ2oMi2DLYgI/+w7b7PjP6NvcVAR3YmdIn1O+jQC4JYPpVLDvzTnZ+ne2gWaBvAUMfhWwG/KyHOfDHU1YImEEcEJJn88GgWp3prUAOpsLmQAw5+GVeEl3p4kAuWE5nrCyuDvMRI+F/N0ab71YsRpG1pOVuZZiz8F65IqD/uVuAPAha/LcaOB3Bx3umN4yAPNaRgGkEueAm+M/DHJTYHIxc+2EdOClynRbpWoMpLonbsPd7n3N2bpCvlep7qSG9OrLe7spDlXJ2HeuC4HsdNu/0Vk1CYa/G9EwvyWLBb67Ot1XIPSvO7nwvTHSQ+7z3OdJt1FX7lu2dWL0/55QW8aLmVLM48o7QPV+RJzW0lxNRWS5Wz49v/SOQx7IoEmJXrtWXzeurpun+O9+dbccZdZ44J+Xh6YvjUj9VN1scStUAtv98Xv75dE+pT+E7xdovVhPN+s8+H/6qWRB/2n6PA1pNDsXowc4Sgb+xVZVQrSOhObcF2vyg5B+gIoenI+yO301FEdbthGEVw0qGdYpLtpKRuwIqHgWgIodrswHMPApMitx5rf+ailZ+kwyKvOXjhK13R79P0Zui5o9h7KJp1b+7GYpr66ZfdppnNSRaDAEedqPmPPNHbnAMzX1fP3duuR0yMzxN1eVovK1H9HreilWcxUf00NCmv2ZXV+lfVAmvC7O832+k5bJkJ/TO+owW4gsta0nfbzbYviWDuucWhdT1u7u1XDQbfx8VmvXcs+Wt5Tl4YkQ0MqAit1yKisjJisSGctuehjzbPtISjn4I3i4npvtDYF2y/OKOZ3aJBenhllzTS5V8mDLtfXXtP842bZV3/eaUzRde+CgC3C/YRTi5QBQXJsX6dj8L4m5+c7A9uPCsIxYizwn//g8nJ8WT; ShowMpin=1733348752122; isProfileV2=false; cto_bundle=HyAxVV9ua3JsMXAwdGtIaEpMSEpJT3NWJTJCQzJ2SFZaQyUyQnpZbCUyQjJ1VHA3eklBRmlyNGtZa29mNlM2aGs1bXUlMkZ4TGJmaVNrSDdkVklqNWFtaXNTJTJCVmtqcW9YZHozbkoyNWkzcXA2JTJCQU9HemVkNElsRlpDTm8zTFQlMkZtNDJiOVZpVGpqd3dSeVd1NUNBQSUyRjZkTG9TbFglMkZYajhzRXowYXAxclI4NnhqNHZBWlFBSEYzd3ROUnNGYjVMbExqWGV2NmNYMXN2T2RtVW92T0klMkZHVyUyRlE1SkppanV5SUdKV212bE51TGdXdGNwOENGZE0zNWE5dnRWa2NBJTJCdktSMXRRTDh3STV6QnEyQ1hYUTR3R0d1VFRKQ0kyRVNUdlcxc2hiemJWZk5XS2dTUVpOZmpNQWhSYyUzRA; api_key=ud748TlJ; redirect=j%3A%7B%22id%22%3Anull%2C%22appname%22%3A%22DozenDiamondsKosh%22%2C%22appiconpath%22%3A%22%22%2C%22redirecturl%22%3A%22https%3A%2F%2Fdozendiamonds.com%22%2C%22description%22%3A%22des%22%7D; _uetsid=65e204f0b22411efaffb0b5f8365d233; _uetvid=c64cf900abf511ef857d55b8ba24b8c6; _ga=GA1.2.1467372255.1732625754; _ga_CDX93S7LDP=GS1.1.1733309126.8.0.1733309128.58.0.0; _csrf=S27CwZuZ96MzZ7aoLZaKi43s; express.sid=s%3Ad11i1OEYWEnQBZV4dFmi0ikeyxc9myUt.A3IRwPywuhIQMHCy9wkwjnfWQ3lTNqcQ%2FjCqRKUlHvs; WZRK_S_W6Z-864-9R6Z=%7B%22p%22%3A4%2C%22s%22%3A1733309969%2C%22t%22%3A1733311276%7D",
                     'X-UserType': 'USER',
                     'X-SourceID': 'WEB, WEB',
                     'X-ClientLocalIP':'CLIENT_LOCAL_IP',
                     'X-ClientPublicIP':'CLIENT_PUBLIC_IP',
                     'X-MACAddress':'MAC_ADDRESS'
                }
            
        
                const requestBody = {
                    mode:mode,
                    exchangeTokens:exchangeTokens
                }
                
                const response = await fetch(url, {
                    method: 'POST',
                    headers: headers,
                    body: JSON.stringify(requestBody),
                    maxBodyLength: Infinity
                });
            
              
                // const data = await response.json();
                console.log(response,'734');
                return response;
                // if (data?.message == "SUCCESS") {
                //     return successResponse(res, 200, "Success", data)
                // } else {
                //     return errorResponse(res, 400, data?.message, data?.status)
                // }
            
            }catch (error) {
                console.log(error,'743');
                return errorResponse(res, 500, "Internal Server Error", {
                    code: "SERVER_ERROR",
                    description: "An unexpected error occurred on the server.",
                    suggestion:
                        "Please try again later or contact support if the issue persists.",
                });
             }


        }
    



module.exports = { angelOneCustomerLogin , angelOneCustomerPortflioGetHoldings ,
    getangelOneCustomerPortflioGetAllHoldings ,getangelOneCustomerPortflioGetPosition ,angelOneCustomerProfile,
    convertPositionangelOneCustomerPortflio ,getAngelOnePlaceOrder,getAngelOneModifyOrder,angelOneFundsAndMargins ,angelOneLogout,
    angelOneCancelOrder,angelOneOrderBook,getAngelOneTradeBook ,getAngelOneLTPData ,getAngelOneIndividualOrderStatus,getAngelOneLiveMarketData};